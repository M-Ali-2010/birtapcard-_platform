'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { Icon } from '@/components/ui/icons'
import { haptic } from '@/components/native-bridge'
import { type RestaurantOrderStatus, formatUzs } from '@/lib/restaurant/types'

type OrderData = {
  order_number: number
  status: RestaurantOrderStatus
  payment_status: string
  payment_method: string | null
  total_uzs: number
  created_at: string
  restaurants: { name: string; slug: string } | null
  dining_tables: { table_number: string } | null
  review_exists: boolean
  restaurant_order_items: { product_name: string; quantity: number; note: string | null; line_total_uzs: number }[]
}

const stages = [
  { key: 'accepted', label: 'Принят' },
  { key: 'preparing', label: 'Готовится' },
  { key: 'ready', label: 'Готово' },
  { key: 'delivered', label: 'Подан' },
]
const statusLabels: Record<RestaurantOrderStatus, string> = {
  new: 'Принят', accepted: 'Принят', preparing: 'Готовится', ready: 'Готово',
  delivered: 'Подан', completed: 'Подан', cancelled: 'Отменён',
}
const ratingLabels = ['', 'Плохо', 'Так себе', 'Нормально', 'Хорошо', 'Отлично']
const reviewTags = ['Долго ждали', 'Невкусно', 'Обслуживание', 'Цена', 'Другое']

function menuPath(order: OrderData | null, clearCart = false) {
  if (!order?.restaurants || !order.dining_tables) return '/'
  const base = '/restaurant/' + order.restaurants.slug + '/table/' + order.dining_tables.table_number
  return clearCart ? base + '?order_again=1' : base
}

function paymentMethodLabel(method: string | null) {
  if (method === 'cash') return 'наличные'
  if (method === 'card') return 'карта'
  if (method === 'terminal') return 'терминал'
  if (method === 'other') return 'другой способ'
  return null
}

export default function OrderTracking({ token }: { token: string }) {
  const [order, setOrder] = useState<OrderData | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [retry, setRetry] = useState(0)
  const [rating, setRating] = useState(0)
  const [tags, setTags] = useState<string[]>([])
  const [comment, setComment] = useState('')
  const [reviewed, setReviewed] = useState(false)
  const [reviewBusy, setReviewBusy] = useState(false)
  const [reviewError, setReviewError] = useState('')
  const lastStatus = useRef<RestaurantOrderStatus | null>(null)

  useEffect(() => {
    let active = true
    let timer: number | null = null
    const originalTitle = document.title
    let controller: AbortController | null = null
    const load = async () => {
      if (document.visibilityState !== 'visible') return
      controller?.abort()
      controller = new AbortController()
      try {
        const response = await fetch('/api/restaurant/public/orders/' + token, { cache: 'no-store', signal: controller.signal })
        const result = await response.json()
        if (!response.ok) throw new Error(result.error ?? 'Заказ не найден')
        if (active) {
          setOrder(result)
          setReviewed(Boolean(result.review_exists))
          setError('')
          if (lastStatus.current && lastStatus.current !== result.status) {
            haptic('LIGHT')
            if (result.status === 'ready') document.title = 'Заказ №' + result.order_number + ' готов!'
          }
          lastStatus.current = result.status
        }
      } catch (caught) {
        if (active && !(caught instanceof DOMException && caught.name === 'AbortError')) {
          setError(caught instanceof Error ? caught.message : 'Не удалось загрузить заказ')
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    const onVisibility = () => { if (document.visibilityState === 'visible') void load() }
    void load()
    timer = window.setInterval(() => {
      if (!['completed', 'cancelled'].includes(order?.status ?? '')) void load()
    }, 5000)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      active = false
      controller?.abort()
      if (timer !== null) window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
      document.title = originalTitle
    }
  }, [token, retry, order?.status])

  async function sendReview() {
    if (!rating || reviewBusy) return
    setReviewBusy(true)
    setReviewError('')
    try {
      const response = await fetch('/api/restaurant/public/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, rating, comment, tags }),
      })
      const result = await response.json()
      if (response.status === 409 && /уже/i.test(result.error ?? '')) {
        setReviewed(true)
        return
      }
      if (!response.ok) throw new Error(result.error ?? 'Не удалось отправить оценку')
      setReviewed(true)
    } catch (caught) {
      setReviewError(caught instanceof Error ? caught.message : 'Проверьте подключение и попробуйте ещё раз')
    } finally {
      setReviewBusy(false)
    }
  }

  if (loading && !order) {
    return (
      <main className="rt-page">
        <section className="rt-card rt-loading" aria-label="Загрузка статуса заказа" aria-busy="true">
          <span className="rt-skeleton rt-skeleton-short" />
          <span className="rt-skeleton rt-skeleton-title" />
          <span className="rt-skeleton" />
          <span className="rt-skeleton rt-skeleton-wide" />
        </section>
      </main>
    )
  }

  if (!order) {
    return (
      <main className="rt-page">
        <section className="rt-card rt-error-state">
          <span className="rt-state-icon"><Icon name="alert" size={22} /></span>
          <h1>Не удалось открыть заказ</h1>
          <p>{error || 'Проверьте ссылку и подключение к интернету.'}</p>
          <button className="rt-send" onClick={() => { setLoading(true); setRetry((value) => value + 1) }}>
            Попробовать снова
          </button>
        </section>
      </main>
    )
  }

  const stage = stages.findIndex((item) => item.key === order.status || (item.key === 'accepted' && order.status === 'new') || (item.key === 'delivered' && order.status === 'completed'))
  const menuHref = menuPath(order)

  return (
    <main className="rt-page">
      <section className="rt-card">
        <header className="rt-nav">
          <Link href={menuHref} className="rt-menu-back"><span aria-hidden="true">←</span> Меню</Link>
          <div className="rt-nav-context">
            <strong>{order.restaurants?.name ?? 'Ресторан'}</strong>
            <span>Стол {order.dining_tables?.table_number ?? '—'}</span>
          </div>
        </header>

        <div className="rt-order-heading">
          <div>
            <p className="rt-success-label"><Icon name="check" size={15} /> Заказ принят</p>
            <h1>Заказ №{order.order_number}</h1>
            <p>Можно заказать ещё, пока готовится этот.</p>
          </div>
          <span className={'rt-status rt-status-' + order.status}>{statusLabels[order.status]}</span>
        </div>

        {order.status === 'cancelled' ? (
          <div className="rt-cancel">
            <Icon name="alert" size={19} />
            <span>Заказ отменён. Обратитесь к сотруднику ресторана.</span>
          </div>
        ) : (
          <ol className="rt-steps" aria-label="Этапы заказа">
            {stages.map((item, index) => {
              const isComplete = index <= stage
              const isCurrent = index === stage
              return (
                <li key={item.key} className={isComplete ? 'is-done' : ''} aria-current={isCurrent ? 'step' : undefined}>
                  <span className="rt-step-marker">
                    {isComplete && <Icon name="check" size={12} />}
                  </span>
                  <span>{item.label}</span>
                </li>
              )
            })}
          </ol>
        )}

        <section className="rt-order-items" aria-label="Состав заказа">
          <h2>Состав заказа</h2>
          {order.restaurant_order_items.map((item, index) => (
            <div className="rt-item" key={index}>
              <span>{item.product_name}<small> × {item.quantity}</small>{item.note && <em>Пожелание: {item.note}</em>}</span>
              <strong>{formatUzs(item.line_total_uzs)}</strong>
            </div>
          ))}
        </section>

        <div className="rt-total">
          <span>Итого <small>· {order.payment_status === 'paid'
            ? 'Оплачено' + (paymentMethodLabel(order.payment_method) ? ' · ' + paymentMethodLabel(order.payment_method) : '')
            : 'Оплата у официанта или на кассе'}</small></span>
          <strong>{formatUzs(order.total_uzs)}</strong>
        </div>
        <p className="rt-refresh"><span className="rt-live-dot" />Статус обновляется автоматически</p>

        {['delivered', 'completed'].includes(order.status) && (
          <div className="rt-review">
            <h2>Как вам заказ?</h2>
            {reviewed ? (
              <div className="rt-review-thanks">
                <p className="rt-thanks"><Icon name="check" size={17} />Спасибо! Мы передадим отзыв администратору.</p>
                <Link className="rt-send" href={menuPath(order, true)}>Заказать ещё</Link>
                <Link className="rt-secondary-link" href={menuHref}>Вернуться в меню</Link>
                {order.payment_status !== 'paid' && <p className="rt-payment-help">Чтобы оплатить, обратитесь к официанту или на кассу.</p>}
              </div>
            ) : (
              <>
                <p>Оцените блюдо и обслуживание</p>
                <div className="rt-stars" role="group" aria-label="Оценка заказа">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={rating === value}
                      aria-label={value + ' из 5 — ' + ratingLabels[value]}
                      className={rating >= value ? 'is-on' : ''}
                      onClick={() => setRating(value)}
                    >
                      <Icon name="star" size={25} />
                    </button>
                  ))}
                </div>
                {rating > 0 && <p className="rt-rating-label" aria-live="polite">{ratingLabels[rating]}</p>}
                {rating > 0 && rating <= 3 && (
                  <fieldset className="rt-review-tags">
                    <legend>Что пошло не так?</legend>
                    <div>
                      {reviewTags.map((tag) => (
                        <button key={tag} type="button" aria-pressed={tags.includes(tag)} className={tags.includes(tag) ? 'is-selected' : ''}
                          onClick={() => setTags((current) => current.includes(tag) ? current.filter((item) => item !== tag) : [...current, tag])}>{tag}</button>
                      ))}
                    </div>
                    <small>Мы передадим это администратору.</small>
                  </fieldset>
                )}
                <label className="sr-only" htmlFor="review-comment">Комментарий к отзыву</label>
                <textarea
                  id="review-comment"
                  value={comment}
                  onChange={(event) => setComment(event.target.value)}
                  maxLength={2000}
                  placeholder="Комментарий (необязательно)"
                />
                {reviewError && <p className="rt-review-error" role="alert">{reviewError}</p>}
                <button className="rt-send" disabled={!rating || reviewBusy} onClick={sendReview}>
                  {reviewBusy ? 'Отправляем…' : 'Оставить отзыв'}
                </button>
              </>
            )}
          </div>
        )}
      </section>
      <div className="rt-bottom-actions">
        <Link className="rt-send" href={menuPath(order, true)}>Заказать ещё</Link>
        {order.payment_status !== 'paid' && <p>Оплата — официанту или на кассе</p>}
      </div>
    </main>
  )
}
