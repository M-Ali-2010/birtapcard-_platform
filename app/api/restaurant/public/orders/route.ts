import { NextRequest, NextResponse } from 'next/server'
import { createServiceRoleClient } from '@/lib/supabase/server'

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

type OrderMenuChange = {
  product_id: string
  name: string
  available: boolean
  previous_price_uzs?: number
  current_price_uzs?: number
}

const GUEST_ORDER_LIMIT = 30

function parseMenuChanges(details: string | null): OrderMenuChange[] {
  if (!details) return []
  try {
    const value: unknown = JSON.parse(details)
    if (typeof value !== 'object' || value === null || !('changes' in value) || !Array.isArray(value.changes)) return []
    return value.changes as OrderMenuChange[]
  } catch {
    return []
  }
}

export async function GET(request: NextRequest) {
  const slug = request.nextUrl.searchParams.get('slug')?.trim() ?? ''
  const tableNumber = request.nextUrl.searchParams.get('table')?.trim() ?? ''
  const tokens = Array.from(new Set((request.nextUrl.searchParams.get('tokens') ?? '').split(',').filter(Boolean)))
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || !/^[\p{L}\p{N}-]{1,12}$/u.test(tableNumber)) {
    return NextResponse.json({ error: 'Проверьте ресторан и номер стола' }, { status: 400 })
  }
  if (tokens.length > GUEST_ORDER_LIMIT || tokens.some((token) => !UUID_PATTERN.test(token))) {
    return NextResponse.json({ error: 'Список заказов недействителен' }, { status: 400 })
  }
  if (!tokens.length) return NextResponse.json([], { headers: { 'Cache-Control': 'no-store' } })

  try {
    const db = createServiceRoleClient()
    const { data: restaurant } = await db.from('restaurants').select('id').eq('slug', slug).maybeSingle()
    if (!restaurant) return NextResponse.json([], { headers: { 'Cache-Control': 'no-store' } })
    const { data: table } = await db.from('dining_tables').select('id').eq('restaurant_id', restaurant.id).eq('table_number', tableNumber).maybeSingle()
    if (!table) return NextResponse.json([], { headers: { 'Cache-Control': 'no-store' } })
    const { data, error } = await db
      .from('restaurant_orders')
      .select('tracking_token, order_number, status, payment_status, payment_method, total_uzs, created_at')
      .eq('restaurant_id', restaurant.id)
      .eq('table_id', table.id)
      .in('tracking_token', tokens)
      .order('created_at', { ascending: false })
      .limit(GUEST_ORDER_LIMIT)
    if (error) {
      console.error('[restaurant-orders] guest list query failed', { code: error.code })
      return NextResponse.json({ error: 'Не удалось загрузить заказы стола' }, { status: 503 })
    }
    return NextResponse.json(data ?? [], { headers: { 'Cache-Control': 'no-store' } })
  } catch {
    return NextResponse.json({ error: 'Список заказов временно недоступен' }, { status: 503 })
  }
}

export async function POST(request: NextRequest) {
  let body: {
    slug?: string
    table?: string
    items?: unknown
    note?: string
    client_request_id?: string
  }
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Некорректный запрос' }, { status: 400 })
  }

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(body.slug ?? '') || !/^[\p{L}\p{N}-]{1,12}$/u.test(body.table ?? '')) {
    return NextResponse.json({ error: 'Проверьте ресторан и номер стола', code: 'INVALID_TABLE' }, { status: 400 })
  }
  if (!UUID_PATTERN.test(body.client_request_id ?? '')) {
    return NextResponse.json({ error: 'Не удалось подготовить заказ. Обновите страницу и попробуйте снова.', code: 'INVALID_REQUEST_ID' }, { status: 400 })
  }
  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > 30) {
    return NextResponse.json({ error: 'В заказе должно быть от 1 до 30 блюд', code: 'INVALID_ITEMS' }, { status: 400 })
  }

  const items = body.items.map((item) => {
    const value = typeof item === 'object' && item !== null ? item as Record<string, unknown> : {}
    return {
      product_id: typeof value.product_id === 'string' ? value.product_id : '',
      product_name: typeof value.product_name === 'string' ? value.product_name.trim().slice(0, 100) : '',
      quantity: Number(value.quantity),
      expected_unit_price_uzs: Number(value.expected_unit_price_uzs),
      modifier_ids: Array.isArray(value.modifier_ids)
        ? value.modifier_ids.filter((id): id is string => typeof id === 'string' && UUID_PATTERN.test(id)).slice(0, 30)
        : [],
      note: typeof value.note === 'string' ? value.note.trim().slice(0, 240) : null,
    }
  })
  if (items.some((item) => (
    !UUID_PATTERN.test(item.product_id)
    || !Number.isInteger(item.quantity)
    || item.quantity < 1
    || item.quantity > 50
    || !Number.isInteger(item.expected_unit_price_uzs)
    || item.expected_unit_price_uzs < 0
  ))) {
    return NextResponse.json({ error: 'Проверьте количество и цену блюд', code: 'INVALID_ITEMS' }, { status: 400 })
  }

  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 1000) : null
  try {
    const { data, error } = await createServiceRoleClient().rpc('create_public_restaurant_order', {
      p_restaurant_slug: body.slug,
      p_table_number: body.table,
      p_items: items,
      p_customer_note: note,
      p_client_request_id: body.client_request_id,
    })

    if (error) {
      if (error.message === 'MENU_CHANGED') {
        return NextResponse.json({
          code: 'MENU_CHANGED',
          error: 'Меню изменилось. Проверьте блюда и актуальную сумму перед повторной отправкой.',
          changes: parseMenuChanges(error.details),
        }, { status: 409 })
      }
      if (error.message === 'Restaurant not accepting orders') {
        return NextResponse.json({ code: 'RESTAURANT_UNAVAILABLE', error: 'Ресторан сейчас не принимает заказы. Позовите официанта.' }, { status: 409 })
      }
      if (error.message === 'Table is disabled or unavailable') {
        return NextResponse.json({ code: 'TABLE_UNAVAILABLE', error: 'Этот стол временно недоступен. Обратитесь к официанту.' }, { status: 409 })
      }
      if (error.message === 'ORDER_LIMIT_REACHED') {
        return NextResponse.json({ code: 'ORDER_LIMIT_REACHED', error: 'Для этого стола сейчас слишком много заказов. Позовите официанта.' }, { status: 429 })
      }
      if (error.message === 'Restaurant not found') {
        return NextResponse.json({ code: 'RESTAURANT_NOT_FOUND', error: 'Ресторан по этой ссылке не найден. Покажите ссылку официанту.' }, { status: 404 })
      }
      console.error('[restaurant-order] RPC failed', { code: error.code })
      return NextResponse.json({ code: 'ORDER_REJECTED', error: 'Не удалось отправить заказ. Проверьте меню и попробуйте ещё раз.' }, { status: 422 })
    }

    const result = data as { id: string; order_number: number; tracking_token: string; duplicate?: boolean }
    return NextResponse.json(result, {
      status: result.duplicate ? 200 : 201,
      headers: { 'Cache-Control': 'no-store' },
    })
  } catch {
    return NextResponse.json({ code: 'ORDER_UNAVAILABLE', error: 'Не удалось связаться с рестораном. Корзина сохранена — попробуйте ещё раз.' }, { status: 503 })
  }
}
