'use client'

import Image from 'next/image'
import type { FormEvent } from 'react'
import { Icon } from '@/components/ui/icons'
import {
  ORDER_STATUS_LABELS,
  ORDER_STATUS_NEXT,
  type RestaurantOrderRow,
  type RestaurantOrderStatus,
  formatUzs,
} from '@/lib/restaurant/types'

export type Table = { id: string; table_number: string; active: boolean; note: string | null }
export type Product = {
  id: string
  name: string
  price_uzs: number
  available: boolean
  image_url: string | null
  portion: string | null
  is_popular: boolean
  is_new: boolean
}
export type Category = { id: string; name: string; menu_products: Product[] }
export type Review = {
  id: string
  rating: number
  sentiment: string | null
  comment: string | null
  created_at: string
  restaurant_orders: { order_number: number } | null
  dining_tables: { table_number: string } | null
}
export type Member = {
  id: string
  user_id: string
  role: 'restaurant_admin' | 'staff' | 'kitchen'
  full_name: string | null
}
export type NewProduct = {
  category_id: string
  name: string
  price_uzs: string
  description: string
  portion: string
  image_url: string
}

type OrderSectionProps = {
  section: 'orders' | 'kitchen'
  orders: RestaurantOrderRow[]
  visibleOrders: RestaurantOrderRow[]
  liveOrders: RestaurantOrderRow[]
  hasLoaded: boolean
  busy: boolean
  onUpdate: (order: RestaurantOrderRow, status?: RestaurantOrderStatus, paymentMethod?: string) => void
}

function OrderCard({ order, section, busy, onUpdate }: Omit<OrderSectionProps, 'orders' | 'visibleOrders' | 'liveOrders' | 'hasLoaded'> & { order: RestaurantOrderRow }) {
  const nextStatus = ORDER_STATUS_NEXT[order.status]
  const kitchenAction: Partial<Record<RestaurantOrderStatus, string>> = {
    accepted: 'Начать готовить',
    preparing: 'Блюдо готово',
    ready: 'Передать гостю',
    delivered: 'Завершить заказ',
  }

  return (
    <article className={'ra-order' + (order.status === 'new' ? ' is-new' : '')}>
      <div className="ra-order-top">
        <strong>№{order.order_number} · стол {order.dining_tables?.table_number ?? '—'}</strong>
        <span className={'ra-status status-' + order.status}>{ORDER_STATUS_LABELS[order.status]}</span>
      </div>
      <time>{new Date(order.created_at).toLocaleString('ru-RU', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' })}</time>
      <ul>
        {order.restaurant_order_items.map((item) => (
          <li key={item.id}>
            <span>{item.product_name} × {item.quantity}{item.note && <small> · {item.note}</small>}</span>
            <strong>{formatUzs(item.line_total_uzs)}</strong>
          </li>
        ))}
      </ul>
      {order.customer_note && <p className="ra-customer-note">Комментарий: {order.customer_note}</p>}
      <div className="ra-order-bottom">
        <strong>{formatUzs(order.total_uzs)}</strong>
        <span>{order.payment_status === 'paid' ? 'Оплачено · ' + order.payment_method : 'Не оплачено'}</span>
      </div>
      <div className="ra-actions">
        {nextStatus && (
          <button disabled={busy} onClick={() => onUpdate(order, nextStatus)}>
            {section === 'kitchen' ? kitchenAction[order.status] : '→ ' + ORDER_STATUS_LABELS[nextStatus]}
          </button>
        )}
        {order.payment_status !== 'paid' && order.status !== 'cancelled' && (
          <select
            aria-label={'Записать оплату заказа ' + order.order_number}
            defaultValue=""
            onChange={(event) => { if (event.target.value) onUpdate(order, undefined, event.target.value) }}
          >
            <option value="" disabled>Записать оплату</option>
            <option value="cash">Наличные</option>
            <option value="card">Карта</option>
            <option value="terminal">Терминал</option>
            <option value="other">Другое</option>
          </select>
        )}
      </div>
    </article>
  )
}

function OrderQueue(props: OrderSectionProps) {
  const { section, orders, visibleOrders, liveOrders, hasLoaded, busy, onUpdate } = props
  return (
    <>
      <div className="ra-summary">
        <span>{section === 'kitchen' ? 'В работе' : 'Активные заказы'}<strong>{liveOrders.length}</strong></span>
        <span>Новые<strong>{orders.filter((order) => order.status === 'new').length}</strong></span>
        <span>Сумма активных<strong>{formatUzs(liveOrders.reduce((sum, order) => sum + order.total_uzs, 0))}</strong></span>
      </div>
      <div className="ra-order-list">
        {hasLoaded && orders.length === 0 && section === 'orders' && (
          <div className="ra-empty">Пока нет заказов. Новые появятся после сканирования QR-кода.</div>
        )}
        {visibleOrders.map((order) => <OrderCard key={order.id} order={order} section={section} busy={busy} onUpdate={onUpdate} />)}
        {hasLoaded && section === 'kitchen' && visibleOrders.length === 0 && (
          <div className="ra-empty">Кухня свободна. Новые заказы появятся автоматически.</div>
        )}
      </div>
    </>
  )
}

export function OrdersSection(props: OrderSectionProps) {
  return <OrderQueue {...props} />
}

export function KitchenSection(props: Omit<OrderSectionProps, 'section'>) {
  return <OrderQueue {...props} section="kitchen" />
}

type MenuSectionProps = {
  categories: Category[]
  categoryName: string
  newProduct: NewProduct
  priceDrafts: Record<string, string>
  busy: boolean
  onCategoryNameChange: (value: string) => void
  onNewProductChange: (value: NewProduct) => void
  onPriceChange: (productId: string, value: string) => void
  onCreateCategory: (event: FormEvent<HTMLFormElement>) => void
  onCreateProduct: (event: FormEvent<HTMLFormElement>) => void
  onUpdatePrice: (product: Product) => void
  onToggleProduct: (product: Product) => void
}

export function MenuSection(props: MenuSectionProps) {
  const {
    categories, categoryName, newProduct, priceDrafts, busy,
    onCategoryNameChange, onNewProductChange, onPriceChange,
    onCreateCategory, onCreateProduct, onUpdatePrice, onToggleProduct,
  } = props

  return (
    <>
      <div className="ra-menu-tools">
        <form onSubmit={onCreateCategory}>
          <label htmlFor="new-category">Новая категория</label>
          <input id="new-category" value={categoryName} onChange={(event) => onCategoryNameChange(event.target.value)} maxLength={100} placeholder="Например, Завтраки" required />
          <button>Добавить категорию</button>
        </form>
        <form onSubmit={onCreateProduct} className="ra-product-form">
          <h2>Новое блюдо</h2>
          <label htmlFor="product-category">Категория</label>
          <select id="product-category" required value={newProduct.category_id || categories[0]?.id || ''} onChange={(event) => onNewProductChange({ ...newProduct, category_id: event.target.value })}>
            <option value="" disabled>Выберите категорию</option>
            {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
          </select>
          <label htmlFor="product-name">Название</label>
          <input id="product-name" required maxLength={100} value={newProduct.name} onChange={(event) => onNewProductChange({ ...newProduct, name: event.target.value })} />
          <label htmlFor="product-price">Цена, сум</label>
          <input id="product-price" type="number" min="0" step="1" required value={newProduct.price_uzs} onChange={(event) => onNewProductChange({ ...newProduct, price_uzs: event.target.value })} />
          <label htmlFor="product-description">Описание</label>
          <input id="product-description" maxLength={600} value={newProduct.description} onChange={(event) => onNewProductChange({ ...newProduct, description: event.target.value })} />
          <label htmlFor="product-portion">Порция</label>
          <input id="product-portion" maxLength={40} value={newProduct.portion} onChange={(event) => onNewProductChange({ ...newProduct, portion: event.target.value })} placeholder="300 г" />
          <label htmlFor="product-image">Фото по HTTPS-ссылке</label>
          <input id="product-image" type="url" value={newProduct.image_url} onChange={(event) => onNewProductChange({ ...newProduct, image_url: event.target.value })} placeholder="https://…" />
          <button disabled={busy || !categories.length}>{busy ? 'Сохраняем…' : 'Добавить блюдо'}</button>
        </form>
      </div>
      <div className="ra-menu">
        {categories.map((category) => (
          <section key={category.id}>
            <h2>{category.name}</h2>
            {category.menu_products.map((product) => (
              <article key={product.id} className="ra-menu-row">
                {product.image_url && <Image src={product.image_url} alt="" width={56} height={56} unoptimized />}
                <div><strong>{product.name}</strong><span>{product.portion ?? 'Порция'}</span></div>
                <label className="sr-only" htmlFor={'price-' + product.id}>Цена блюда {product.name}</label>
                <input id={'price-' + product.id} className="ra-price-input" type="number" min="0" step="1" value={priceDrafts[product.id] ?? String(product.price_uzs)} onChange={(event) => onPriceChange(product.id, event.target.value)} />
                <button className="ra-price-save" onClick={() => onUpdatePrice(product)}>Сохранить цену</button>
                <button className={product.available ? 'ra-available' : ''} onClick={() => onToggleProduct(product)}>{product.available ? 'В меню' : 'Скрыто'}</button>
              </article>
            ))}
          </section>
        ))}
      </div>
    </>
  )
}

type TablesSectionProps = {
  slug: string
  tables: Table[]
  tableNumber: string
  qrData: Record<string, string>
  tableLinks: Record<string, string>
  nfcSupported: boolean
  nfcBusyTableId: string
  nfcFeedback: Record<string, { kind: 'success' | 'error' | 'pending'; message: string }>
  onTableNumberChange: (value: string) => void
  onAddTable: (event: FormEvent<HTMLFormElement>) => void
  onToggleTable: (table: Table) => void
  onCopyNfcLink: (tableId: string) => void
  onWriteNfcLink: (tableId: string) => void
}

export function TablesSection(props: TablesSectionProps) {
  const {
    slug, tables, tableNumber, qrData, tableLinks, nfcSupported, nfcBusyTableId, nfcFeedback,
    onTableNumberChange, onAddTable, onToggleTable, onCopyNfcLink, onWriteNfcLink,
  } = props

  return (
    <>
      <form onSubmit={onAddTable} className="ra-add-table">
        <label htmlFor="table-number">Добавить стол</label>
        <input id="table-number" value={tableNumber} onChange={(event) => onTableNumberChange(event.target.value)} maxLength={12} placeholder="Например, 9" />
        <button disabled={!tableNumber.trim()}>Добавить</button>
      </form>
      <div className="ra-tables">
        {tables.map((table) => (
          <article className="ra-table" key={table.id}>
            <strong>Стол {table.table_number}</strong>
            <span>{table.active ? 'Активен' : 'Отключён'}</span>
            {qrData[table.id] && <Image src={qrData[table.id]} alt={'QR-код меню для стола ' + table.table_number} width={220} height={220} unoptimized />}
            <span className="ra-table-link-label">Ссылка для NFC</span>
            <code aria-label={'Ссылка для NFC-метки стола ' + table.table_number}>
              {tableLinks[table.id] ?? '/restaurant/' + slug + '/table/' + encodeURIComponent(table.table_number)}
            </code>
            {nfcFeedback[table.id] && (
              <span className={'ra-nfc-feedback is-' + nfcFeedback[table.id].kind} role="status">{nfcFeedback[table.id].message}</span>
            )}
            <div className="ra-table-actions">
              <button disabled={!tableLinks[table.id]} onClick={() => onCopyNfcLink(table.id)}>Скопировать ссылку NFC</button>
              {nfcSupported && <button disabled={!tableLinks[table.id] || nfcBusyTableId === table.id} onClick={() => onWriteNfcLink(table.id)}>{nfcBusyTableId === table.id ? 'Поднесите метку…' : 'Записать NFC-метку'}</button>}
              <button onClick={() => onToggleTable(table)}>{table.active ? 'Отключить' : 'Включить'}</button>
              <button onClick={() => window.print()}>Печать QR</button>
            </div>
          </article>
        ))}
      </div>
    </>
  )
}

export function FeedbackSection({ reviews, hasLoaded }: { reviews: Review[]; hasLoaded: boolean }) {
  return (
    <>
      <div className="ra-summary">
        <span>Средняя оценка<strong>{reviews.length ? (reviews.reduce((sum, item) => sum + item.rating, 0) / reviews.length).toFixed(1) : '—'} / 5</strong></span>
        <span>Всего отзывов<strong>{reviews.length}</strong></span>
      </div>
      <div className="ra-reviews">
        {hasLoaded && !reviews.length && <div className="ra-empty">Отзывов пока нет. Гости смогут оценить заказ после получения.</div>}
        {reviews.map((review) => (
          <article key={review.id}>
            <div>
              <strong>{Array.from({ length: 5 }, (_, index) => <Icon key={index} name="star" size={15} className={index < review.rating ? 'is-filled' : ''} />)}</strong>
              <time>{new Date(review.created_at).toLocaleDateString('ru-RU')}</time>
            </div>
            <p>{review.comment || 'Без комментария'}</p>
            <small>Заказ №{review.restaurant_orders?.order_number ?? '—'} · стол {review.dining_tables?.table_number ?? '—'}</small>
          </article>
        ))}
      </div>
    </>
  )
}

type TeamSectionProps = {
  members: Member[]
  staffEmail: string
  staffRole: Member['role']
  busy: boolean
  hasLoaded: boolean
  onStaffEmailChange: (value: string) => void
  onStaffRoleChange: (value: Member['role']) => void
  onAddStaff: (event: FormEvent<HTMLFormElement>) => void
  onRemoveStaff: (member: Member) => void
}

export function TeamSection(props: TeamSectionProps) {
  const { members, staffEmail, staffRole, busy, hasLoaded, onStaffEmailChange, onStaffRoleChange, onAddStaff, onRemoveStaff } = props
  return (
    <>
      <form className="ra-add-table ra-staff-form" onSubmit={onAddStaff}>
        <label htmlFor="staff-email">Добавить аккаунт BirTapCard</label>
        <input id="staff-email" type="email" required value={staffEmail} onChange={(event) => onStaffEmailChange(event.target.value)} placeholder="name@example.com" />
        <select aria-label="Роль сотрудника" value={staffRole} onChange={(event) => onStaffRoleChange(event.target.value as Member['role'])}>
          <option value="staff">Сотрудник зала</option>
          <option value="kitchen">Кухня</option>
          <option value="restaurant_admin">Администратор</option>
        </select>
        <button disabled={busy || !staffEmail.trim()}>{busy ? 'Сохраняем…' : 'Назначить доступ'}</button>
        <small>Аккаунт должен быть зарегистрирован в BirTapCard.</small>
      </form>
      <div className="ra-reviews">
        {hasLoaded && !members.length && <div className="ra-empty">Пока нет назначенных сотрудников.</div>}
        {members.map((member) => (
          <article className="ra-member" key={member.id}>
            <div>
              <strong>{member.full_name || 'Пользователь'}</strong>
              <span>{member.role === 'restaurant_admin' ? 'Администратор ресторана' : member.role === 'kitchen' ? 'Кухня' : 'Сотрудник зала'}</span>
            </div>
            <code>{member.user_id}</code>
            <button disabled={busy} onClick={() => onRemoveStaff(member)}>Убрать доступ</button>
          </article>
        ))}
      </div>
    </>
  )
}
