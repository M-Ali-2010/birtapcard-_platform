'use client'

import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import QRCode from 'qrcode'
import type { RestaurantOrderRow, RestaurantOrderStatus } from '@/lib/restaurant/types'
import {
  FeedbackSection,
  KitchenSection,
  MenuSection,
  OrdersSection,
  TablesSection,
  TeamSection,
  type Category,
  type Member,
  type NewProduct,
  type Review,
  type Table,
} from '@/components/restaurant/admin-sections'

type Section = 'orders' | 'kitchen' | 'menu' | 'tables' | 'feedback' | 'team'

export default function RestaurantAdminPanel({ restaurantId, slug, section }: { restaurantId: string; slug: string; section: Section }) {
  const [orders, setOrders] = useState<RestaurantOrderRow[]>([])
  const [tables, setTables] = useState<Table[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [reviews, setReviews] = useState<Review[]>([])
  const [members, setMembers] = useState<Member[]>([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [hasLoaded, setHasLoaded] = useState(false)
  const [tableNumber, setTableNumber] = useState('')
  const [staffEmail, setStaffEmail] = useState('')
  const [staffRole, setStaffRole] = useState<Member['role']>('staff')
  const [categoryName, setCategoryName] = useState('')
  const [newProduct, setNewProduct] = useState<NewProduct>({ category_id: '', name: '', price_uzs: '', description: '', portion: '', image_url: '' })
  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({})
  const [qrData, setQrData] = useState<Record<string, string>>({})
  const [tableLinks, setTableLinks] = useState<Record<string, string>>({})
  const [nfcSupported, setNfcSupported] = useState(false)
  const [nfcBusyTableId, setNfcBusyTableId] = useState('')
  const [nfcFeedback, setNfcFeedback] = useState<Record<string, { kind: 'success' | 'error' | 'pending'; message: string }>>({})
  const base = '/api/restaurant/admin/' + restaurantId

  const load = useCallback(async () => {
    setError('')
    try {
      if (section === 'orders' || section === 'kitchen') {
        const response = await fetch(base + '/orders', { cache: 'no-store' })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error)
        setOrders(data)
      }
      if (section === 'tables') {
        const response = await fetch(base + '/tables', { cache: 'no-store' })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error)
        setTables(data)
      }
      if (section === 'menu') {
        const response = await fetch(base + '/menu', { cache: 'no-store' })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error)
        setCategories(data)
      }
      if (section === 'feedback') {
        const response = await fetch(base + '/feedback', { cache: 'no-store' })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error)
        setReviews(data)
      }
      if (section === 'team') {
        const response = await fetch(base + '/staff', { cache: 'no-store' })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error)
        setMembers(data)
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Не удалось загрузить данные')
    } finally {
      setHasLoaded(true)
    }
  }, [base, section])

  useEffect(() => { void load() }, [load])

  useEffect(() => {
    if (section !== 'tables') return
    const origin = window.location.origin
    setNfcSupported(window.isSecureContext && 'NDEFReader' in window)
    Promise.all(tables.map(async (table) => {
      const url = new URL('/restaurant/' + slug + '/table/' + encodeURIComponent(table.table_number), origin).toString()
      const qr = await QRCode.toDataURL(url, { width: 220, margin: 1, color: { dark: '#151714', light: '#ffffff' } })
      return [table.id, { url, qr }] as const
    })).then((pairs) => {
      setTableLinks(Object.fromEntries(pairs.map(([id, value]) => [id, value.url])))
      setQrData(Object.fromEntries(pairs.map(([id, value]) => [id, value.qr])))
    }).catch(() => setError('Не удалось создать QR-коды'))
  }, [section, slug, tables])

  useEffect(() => {
    if (section !== 'orders' && section !== 'kitchen') return
    const timer = window.setInterval(() => { void load() }, 8000)
    return () => window.clearInterval(timer)
  }, [load, section])

  async function updateOrder(order: RestaurantOrderRow, status?: RestaurantOrderStatus, paymentMethod?: string) {
    setBusy(true)
    setError('')
    try {
      const response = await fetch(base + '/orders', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: order.id, status, payment_method: paymentMethod }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error)
      await load()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Не удалось обновить заказ')
    } finally {
      setBusy(false)
    }
  }

  async function toggleProduct(product: Category['menu_products'][number]) {
    const response = await fetch(base + '/menu', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: product.id, available: !product.available }),
    })
    const data = await response.json()
    if (!response.ok) setError(data.error ?? 'Не удалось обновить блюдо')
    else await load()
  }

  async function updatePrice(product: Category['menu_products'][number]) {
    const price = Number(priceDrafts[product.id] ?? product.price_uzs)
    if (!Number.isInteger(price) || price < 0) {
      setError('Цена должна быть целым числом в сумах')
      return
    }
    const response = await fetch(base + '/menu', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: product.id, price_uzs: price }),
    })
    const data = await response.json()
    if (!response.ok) setError(data.error ?? 'Не удалось обновить цену')
    else {
      setPriceDrafts((drafts) => {
        const next = { ...drafts }
        delete next[product.id]
        return next
      })
      await load()
    }
  }

  async function createCategory(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const response = await fetch(base + '/menu', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind: 'category', name: categoryName }),
    })
    const data = await response.json()
    if (!response.ok) setError(data.error ?? 'Не удалось создать категорию')
    else {
      setCategoryName('')
      await load()
    }
  }

  async function createProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const response = await fetch(base + '/menu', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: 'product',
          ...newProduct,
          category_id: newProduct.category_id || categories[0]?.id,
          price_uzs: Number(newProduct.price_uzs),
        }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error)
      setNewProduct((current) => ({ ...current, name: '', price_uzs: '', description: '', portion: '', image_url: '' }))
      await load()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Не удалось добавить блюдо')
    } finally {
      setBusy(false)
    }
  }

  async function addTable(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!tableNumber.trim()) return
    const response = await fetch(base + '/tables', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ table_number: tableNumber }),
    })
    const data = await response.json()
    if (!response.ok) setError(data.error)
    else {
      setTableNumber('')
      await load()
    }
  }

  async function toggleTable(table: Table) {
    const response = await fetch(base + '/tables', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: table.id, active: !table.active }),
    })
    const data = await response.json()
    if (!response.ok) setError(data.error)
    else await load()
  }

  async function copyNfcLink(tableId: string) {
    const url = tableLinks[tableId]
    if (!url) return
    try {
      await navigator.clipboard.writeText(url)
      setNfcFeedback((current) => ({ ...current, [tableId]: { kind: 'success', message: 'Ссылка скопирована — её можно записать на NFC-метку.' } }))
    } catch {
      setNfcFeedback((current) => ({ ...current, [tableId]: { kind: 'error', message: 'Не удалось скопировать автоматически. Выделите ссылку выше и скопируйте её вручную.' } }))
    }
  }

  async function writeNfcLink(tableId: string) {
    const url = tableLinks[tableId]
    const NDEFReader = (window as Window & {
      NDEFReader?: new () => { write: (message: { records: { recordType: 'url'; data: string }[] }) => Promise<void> }
    }).NDEFReader
    if (!url || !NDEFReader) return
    setNfcBusyTableId(tableId)
    setNfcFeedback((current) => ({ ...current, [tableId]: { kind: 'pending', message: 'Поднесите NFC-метку к телефону…' } }))
    try {
      await new NDEFReader().write({ records: [{ recordType: 'url', data: url }] })
      setNfcFeedback((current) => ({ ...current, [tableId]: { kind: 'success', message: 'Готово. При касании метки откроется меню этого стола.' } }))
    } catch {
      setNfcFeedback((current) => ({ ...current, [tableId]: { kind: 'error', message: 'Не удалось записать метку. Проверьте, что NFC включён, метка рядом и она поддерживает запись.' } }))
    } finally {
      setNfcBusyTableId('')
    }
  }

  async function addStaff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const response = await fetch(base + '/staff', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: staffEmail, role: staffRole }),
      })
      const data = await response.json()
      if (!response.ok) throw new Error(data.error)
      setStaffEmail('')
      await load()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Не удалось назначить роль')
    } finally {
      setBusy(false)
    }
  }

  async function removeStaff(member: Member) {
    const response = await fetch(base + '/staff?user_id=' + encodeURIComponent(member.user_id), { method: 'DELETE' })
    const data = await response.json()
    if (!response.ok) setError(data.error ?? 'Не удалось убрать доступ')
    else await load()
  }

  const liveOrders = useMemo(() => orders.filter((order) => !['completed', 'cancelled'].includes(order.status)), [orders])
  const visibleOrders = section === 'kitchen'
    ? orders.filter((order) => ['new', 'accepted', 'preparing', 'ready'].includes(order.status))
    : orders
  const title = {
    orders: 'Заказы',
    kitchen: 'Кухня',
    menu: 'Меню',
    tables: 'Столы, QR и NFC',
    feedback: 'Отзывы гостей',
    team: 'Команда ресторана',
  }[section]

  return (
    <div className={'ra-panel' + (section === 'kitchen' ? ' ra-kitchen' : '')}>
      <div className="ra-title-row">
        <div>
          <h1>{title}</h1>
          <p>
            {section === 'kitchen'
              ? 'Очередь кухни · обновляется автоматически'
              : section === 'orders'
                ? 'Заказы гостей в зале и их оплата'
                : section === 'tables'
                  ? 'QR-код для печати и ссылка для NFC-метки ведут к меню нужного стола'
                  : section === 'menu'
                    ? 'Блюда и доступность для гостей'
                    : 'Оценки и комментарии гостей'}
          </p>
        </div>
        <button className="ra-refresh" onClick={() => void load()}>Обновить</button>
      </div>
      {error && <div className="ra-error" role="alert">{error}</div>}
      {!hasLoaded && <div className="ra-loading-banner" role="status"><span className="rm-spinner" aria-hidden="true" />Загружаем данные…</div>}

      {(section === 'orders' || section === 'kitchen') && (
        section === 'kitchen'
          ? <KitchenSection orders={orders} visibleOrders={visibleOrders} liveOrders={liveOrders} hasLoaded={hasLoaded} busy={busy} onUpdate={updateOrder} />
          : <OrdersSection section="orders" orders={orders} visibleOrders={visibleOrders} liveOrders={liveOrders} hasLoaded={hasLoaded} busy={busy} onUpdate={updateOrder} />
      )}
      {section === 'menu' && (
        <MenuSection
          categories={categories}
          categoryName={categoryName}
          newProduct={newProduct}
          priceDrafts={priceDrafts}
          busy={busy}
          onCategoryNameChange={setCategoryName}
          onNewProductChange={setNewProduct}
          onPriceChange={(productId, value) => setPriceDrafts((drafts) => ({ ...drafts, [productId]: value }))}
          onCreateCategory={createCategory}
          onCreateProduct={createProduct}
          onUpdatePrice={updatePrice}
          onToggleProduct={toggleProduct}
        />
      )}
      {section === 'tables' && (
        <TablesSection
          slug={slug}
          tables={tables}
          tableNumber={tableNumber}
          qrData={qrData}
          tableLinks={tableLinks}
          nfcSupported={nfcSupported}
          nfcBusyTableId={nfcBusyTableId}
          nfcFeedback={nfcFeedback}
          onTableNumberChange={setTableNumber}
          onAddTable={addTable}
          onToggleTable={toggleTable}
          onCopyNfcLink={copyNfcLink}
          onWriteNfcLink={writeNfcLink}
        />
      )}
      {section === 'feedback' && <FeedbackSection reviews={reviews} hasLoaded={hasLoaded} />}
      {section === 'team' && (
        <TeamSection
          members={members}
          staffEmail={staffEmail}
          staffRole={staffRole}
          busy={busy}
          hasLoaded={hasLoaded}
          onStaffEmailChange={setStaffEmail}
          onStaffRoleChange={setStaffRole}
          onAddStaff={addStaff}
          onRemoveStaff={removeStaff}
        />
      )}
    </div>
  )
}
