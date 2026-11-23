import { NextRequest, NextResponse } from 'next/server'
import { createServiceRoleClient } from '@/lib/supabase/server'

export async function GET(_request: NextRequest, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  if (!/^[0-9a-f-]{36}$/i.test(token)) return NextResponse.json({ error: 'Заказ не найден' }, { status: 404 })
  const db = createServiceRoleClient()
  const { data, error } = await db
    .from('restaurant_orders')
    .select('id, order_number, status, payment_status, payment_method, total_uzs, created_at, restaurants(name, slug), dining_tables(table_number), restaurant_order_items(product_name, quantity, unit_price_uzs, modifiers, note, line_total_uzs)')
    .eq('tracking_token', token).maybeSingle()
  if (error) {
    console.error('[restaurant-order] guest tracking query failed', { code: error.code })
    return NextResponse.json({ error: 'Не удалось загрузить заказ. Попробуйте ещё раз.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }
  if (!data) return NextResponse.json({ error: 'Заказ не найден' }, { status: 404, headers: { 'Cache-Control': 'no-store' } })

  const { data: review, error: reviewError } = await db
    .from('restaurant_reviews')
    .select('id')
    .eq('order_id', data.id)
    .maybeSingle()
  if (reviewError) {
    console.error('[restaurant-order] guest review lookup failed', { code: reviewError.code })
    return NextResponse.json({ error: 'Не удалось загрузить заказ. Попробуйте ещё раз.' }, { status: 503, headers: { 'Cache-Control': 'no-store' } })
  }

  const order = Object.fromEntries(Object.entries(data).filter(([key]) => key !== 'id'))
  return NextResponse.json({ ...order, review_exists: Boolean(review) }, { headers: { 'Cache-Control': 'no-store' } })
}
