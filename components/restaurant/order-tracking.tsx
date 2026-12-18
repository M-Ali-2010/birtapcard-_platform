'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { Icon } from '@/components/ui/icons'
import {
  type RestaurantOrderStatus,
} from '@/lib/restaurant/types'
import { updateGuestOrderStatus } from '@/lib/restaurant/guest-session'
import { getVenueProfile, resolveVenueLanguage } from '@/lib/restaurant/venue-profiles'
import {
  MENU_COPY,
  getMenuProductNameBySlug,
  getMenuStatus,
  getReviewTagLabel,
  formatMenuPrice,
  type MenuLanguage,
} from '@/lib/restaurant/menu-language'

type OrderData = {
  id?: string
  order_number: number
  status: RestaurantOrderStatus
  payment_status: string
  total_uzs: number
  created_at: string
  has_review?: boolean
  review_rating?: number | null
  restaurants: { name: string; slug: string } | null
  dining_tables: { table_number: string } | null
  restaurant_order_items: {
    product_name: string
    quantity: number
    line_total_uzs: number
    menu_products?: { slug: string } | null
  }[]
}

const GUEST_STAGES: RestaurantOrderStatus[] = [
  'accepted',
  'preparing',
  'ready',
  'delivered',
]

const REVIEW_TAGS = [
  'Вкусно',
  'Быстро',
  'Горячее',
  'Красиво',
  'Сервис',
]

export default function OrderTracking({ token }: { token: string }) {
  const router = useRouter()
  const [order, setOrder] = useState<OrderData | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [retry, setRetry] = useState(0)
  const [language, setLanguage] = useState<MenuLanguage>('uz')

  const [rating, setRating] = useState(0)
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [comment, setComment] = useState('')
  const [reviewed, setReviewed] = useState(false)
  const [reviewBusy, setReviewBusy] = useState(false)
  const [reviewError, setReviewError] = useState('')

  const [cancelBusy, setCancelBusy] = useState(false)
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false)
  const [cancelError, setCancelError] = useState('')

  useEffect(() => {
    let active = true
    const load = async () => {
      try {
        const response = await fetch('/api/restaurant/public/orders/' + token, { cache: 'no-store' })
        const result = await response.json()
        if (!response.ok) throw new Error('order-not-found')
        if (active) {
          setOrder(result)
          setError('')
          let savedLanguage: string | null = null
          try {
            savedLanguage = result.restaurants?.slug
              ? window.localStorage.getItem(`birtapcard:menu-language:${result.restaurants.slug}`)
              : null
          } catch {
            // Storage blocked: use the venue's default language.
          }
          const nextLanguage: MenuLanguage = resolveVenueLanguage(getVenueProfile(result.restaurants?.slug), savedLanguage)
          setLanguage(nextLanguage)
          document.documentElement.lang = nextLanguage
          if (result.has_review) setReviewed(true)
          if (result.restaurants?.slug && result.dining_tables?.table_number) {
            updateGuestOrderStatus(
              result.restaurants.slug,
              result.dining_tables.table_number,
              token,
              result.status,
            )
          }
        }
      } catch (caught) {
        if (active) setError('load-error')
      } finally {
        if (active) setLoading(false)
      }
    }
    load()
    const timer = window.setInterval(load, 5000)
    return () => { active = false; window.clearInterval(timer) }
  }, [token, retry])

  function toggleTag(tag: string) {
    const removing = selectedTags.includes(tag)
    setSelectedTags(prev => removing ? prev.filter(t => t !== tag) : [...prev, tag])
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try { navigator.vibrate(removing ? 5 : 10) } catch {}
    }
  }

  async function sendReview() {
    if (!rating || reviewBusy) return
    setReviewBusy(true)
    setReviewError('')
    try {
      const response = await fetch('/api/restaurant/public/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, rating, comment, tags: selectedTags }),
      })
      const result = await response.json()
      if (!response.ok) {
        if (response.status === 409) { setReviewed(true); return }
        throw new Error('send-error')
      }
      setReviewed(true)
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try { navigator.vibrate(20) } catch {}
      }
    } catch (caught) {
      setReviewError(caught instanceof Error ? caught.message : 'send-error')
    } finally {
      setReviewBusy(false)
    }
  }

  async function cancelOrder() {
    if (cancelBusy) return
    setCancelBusy(true)
    setCancelError('')
    try {
      const response = await fetch('/api/restaurant/public/orders/' + token, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cancel' }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error('cancel-error')
      setCancelConfirmOpen(false)
      setOrder(prev => prev ? { ...prev, status: 'cancelled' } : null)
      if (order?.restaurants?.slug && order?.dining_tables?.table_number) {
        updateGuestOrderStatus(order.restaurants.slug, order.dining_tables.table_number, token, 'cancelled')
      }
    } catch (caught) {
      setCancelError(caught instanceof Error ? caught.message : 'cancel-error')
    } finally {
      setCancelBusy(false)
    }
  }

  if (loading && !order) {
    return (
      <main className="ot-page">
        <div className="ot-container">
          <div className="ot-loading">
            <div className="ot-spinner" />
            <span>{MENU_COPY[language].loadingOrder}</span>
          </div>
        </div>
      </main>
    )
  }

  if (!order) {
    return (
      <main className="ot-page">
        <div className="ot-container">
          <div className="ot-error">
            <Icon name="alert" size={32} />
            <h1>{MENU_COPY[language].orderNotFound}</h1>
            <p>{error === 'order-not-found' ? MENU_COPY[language].orderNotFound : error === 'load-error' ? MENU_COPY[language].connectionError : MENU_COPY[language].checkLink}</p>
            <button onClick={() => { setLoading(true); setRetry(v => v + 1) }}>
              {MENU_COPY[language].retryOrder}
            </button>
          </div>
        </div>
      </main>
    )
  }

  const menuHref = order.restaurants && order.dining_tables
    ? `/restaurant/${order.restaurants.slug}/table/${order.dining_tables.table_number}`
    : '/'

  let activeStageIndex = 0
  if (order.status === 'new' || order.status === 'accepted') activeStageIndex = 0
  else if (order.status === 'preparing') activeStageIndex = 1
  else if (order.status === 'ready') activeStageIndex = 2
  else if (order.status === 'delivered' || order.status === 'completed') activeStageIndex = 3

  const isCancelled = order.status === 'cancelled'
  const isCompleted = ['delivered', 'completed'].includes(order.status)
  const copy = MENU_COPY[language]
  const statusLabel = getMenuStatus(order.status, language)
  const localizedError = (value: string, fallback: string) => value === 'cancel-error' || value === 'send-error' ? fallback : value

  const venuePageClass = getVenueProfile(order.restaurants?.slug).orderPageClass

  return (
    <main className={'ot-page' + (venuePageClass ? ' ' + venuePageClass : '')}>
      <div className="ot-container">
        {/* Компактный header */}
        <header className="ot-header">
          <Link href={menuHref} className="ot-back">
            <Icon name="arrowLeft" size={20} />
          </Link>
          <div className="ot-header-info">
            <strong>{order.restaurants?.name ?? copy.restaurant}</strong>
            <span>{copy.table} {order.dining_tables?.table_number}</span>
          </div>
          <div className="ot-live">
            <span className="ot-live-dot" />
          </div>
        </header>

        {/* Основная карточка */}
        <div className="ot-card">
          {/* Заголовок заказа */}
          <div className="ot-order-header">
            <div>
              <h1>{copy.order} №{order.order_number}</h1>
              <span className="ot-time">
                {new Date(order.created_at).toLocaleTimeString(language === 'en' ? 'en-US' : 'ru-RU', { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
            <span className={`ot-badge ot-badge-${order.status}`}>
              {statusLabel}
            </span>
          </div>

          {/* Прогресс-бар горизонтальный */}
          {!isCancelled && (
            <div className="ot-progress">
              {GUEST_STAGES.map((stage, idx) => {
                const isDone = idx <= activeStageIndex
                const isCurrent = idx === activeStageIndex
                return (
                  <div key={stage} className={`ot-step ${isDone ? 'is-done' : ''} ${isCurrent ? 'is-current' : ''}`}>
                    <div className="ot-step-dot">
                      {isDone && <Icon name="check" size={12} />}
                    </div>
                    <span>{stage === 'delivered' ? copy.served : getMenuStatus(stage, language)}</span>
                  </div>
                )
              })}
              <div className="ot-progress-line">
                <div className="ot-progress-fill" style={{ width: `${(activeStageIndex / 3) * 100}%` }} />
              </div>
            </div>
          )}

          {/* Отменён */}
          {isCancelled && (
            <div className="ot-cancelled">
              <Icon name="close" size={20} />
              <span>{copy.cancelledOrder}</span>
            </div>
          )}

          {/* Состав заказа */}
          <div className="ot-items">
            {order.restaurant_order_items.map((item, i) => (
              <div key={i} className="ot-item">
                <span className="ot-item-qty">{item.quantity}×</span>
                <span className="ot-item-name">{getMenuProductNameBySlug(item.menu_products?.slug, item.product_name, language)}</span>
                <span className="ot-item-price">{formatMenuPrice(item.line_total_uzs, language)}</span>
              </div>
            ))}
          </div>

          {/* Итого */}
          <div className="ot-total">
            <span>{copy.total}</span>
            <strong>{formatMenuPrice(order.total_uzs, language)}</strong>
          </div>

          {/* Кнопка отмены - только для новых заказов */}
          {order.status === 'new' && !cancelConfirmOpen && (
            <button className="ot-cancel-btn" onClick={() => setCancelConfirmOpen(true)}>
              {copy.cancelOrder}
            </button>
          )}

          {/* Подтверждение отмены */}
          {cancelConfirmOpen && (
            <div className="ot-cancel-confirm">
              <span>{copy.confirmCancel}</span>
              {cancelError && <p className="ot-error-text">{localizedError(cancelError, copy.cancelOrder)}</p>}
              <div className="ot-cancel-actions">
                <button className="ot-btn-danger" disabled={cancelBusy} onClick={cancelOrder}>
                  {cancelBusy ? '...' : copy.yes}
                </button>
                <button className="ot-btn-secondary" disabled={cancelBusy} onClick={() => setCancelConfirmOpen(false)}>
                  {copy.no}
                </button>
              </div>
            </div>
          )}

          {/* Отзыв */}
          {isCompleted && !reviewed && (
            <div className="ot-review">
              <span className="ot-review-title">{copy.rateOrder}</span>
              <div className="ot-stars">
                {[1, 2, 3, 4, 5].map(v => (
                  <button
                    key={v}
                    className={rating >= v ? 'is-on' : ''}
                    onClick={() => {
                      setRating(v)
                      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
                        try { navigator.vibrate(5 + v * 2) } catch {}
                      }
                    }}
                  >
                    <Icon name="star" size={28} />
                  </button>
                ))}
              </div>
              {rating > 0 && (
                <>
                  <div className="ot-tags">
                    {REVIEW_TAGS.map(tag => (
                      <button
                        key={tag}
                        className={selectedTags.includes(tag) ? 'is-selected' : ''}
                        onClick={() => toggleTag(tag)}
                      >
                        {getReviewTagLabel(tag, language)}
                      </button>
                    ))}
                  </div>
                  <textarea
                    value={comment}
                    onChange={e => setComment(e.target.value)}
                    placeholder={copy.reviewPlaceholder}
                    maxLength={500}
                  />
                  {reviewError && <p className="ot-error-text">{localizedError(reviewError, copy.submitReview)}</p>}
                  <button className="ot-btn-primary" disabled={reviewBusy} onClick={sendReview}>
                    {reviewBusy ? copy.sendingReview : copy.submitReview}
                  </button>
                </>
              )}
            </div>
          )}

          {isCompleted && reviewed && (
            <div className="ot-thanks">
              <Icon name="check" size={20} />
              <span>{copy.thanksReview}</span>
            </div>
          )}
        </div>

        {/* Единственная CTA кнопка внизу */}
        <Link href={menuHref} className="ot-cta">
          <Icon name="plus" size={18} />
          <span>{copy.orderAgain}</span>
        </Link>

        <p className="ot-hint">{copy.paymentHint}</p>
      </div>
    </main>
  )
}
