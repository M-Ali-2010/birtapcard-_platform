'use client'

import Image from 'next/image'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Icon } from '@/components/ui/icons'
import { useConfirm } from '@/components/ui/kit'
import { useToast } from '@/components/ui/toast'
import { haptic } from '@/components/native-bridge'
import type { PublicProduct, PublicRestaurantMenu } from '@/lib/restaurant/types'
import { formatUzs } from '@/lib/restaurant/types'
import {
  emptyGuestSession,
  getGuestStorage,
  guestSessionKey,
  readGuestSession,
  subscribeToGuestSession,
  writeGuestSession,
  type GuestCartItem,
  type GuestOrderReference,
  type GuestSession,
} from '@/lib/restaurant/guest-session'

type CartLine = { product: PublicProduct; quantity: number; note: string }
type GuestOrder = GuestOrderReference & {
  status: string
  payment_status: string
  payment_method: string | null
  total_uzs: number
}
type MenuChange = {
  product_id: string
  name: string
  available: boolean
  previous_price_uzs?: number
  current_price_uzs?: number
}
const EMPTY_CART: GuestCartItem[] = []
const EMPTY_SESSION = emptyGuestSession(0)
const GUEST_ORDER_STATUS: Record<string, string> = {
  new: 'Принят', accepted: 'Принят', preparing: 'Готовится', ready: 'Готово', delivered: 'Подан',
  completed: 'Подан', cancelled: 'Отменён',
}

function createRequestId(): string {
  const bytes = new Uint8Array(16)
  window.crypto.getRandomValues(bytes)
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('')
  return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20)
}

export default function RestaurantMenu({ menu }: { menu: PublicRestaurantMenu }) {
  const router = useRouter()
  const confirm = useConfirm()
  const { toast } = useToast()
  const sessionKey = guestSessionKey(menu.restaurant.slug, menu.table.table_number)
  const productById = useMemo(() => new Map(menu.categories.flatMap((category) => category.menu_products).map((product) => [product.id, product])), [menu.categories])
  const [session, setSession] = useState<GuestSession | null>(null)
  const sessionRef = useRef<GuestSession | null>(null)
  const [sessionReady, setSessionReady] = useState(false)
  const [sessionNotice, setSessionNotice] = useState('')
  const [selectedCategory, setSelectedCategory] = useState(menu.categories[0]?.id ?? '')
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [cartOpen, setCartOpen] = useState(false)
  const [myOrdersOpen, setMyOrdersOpen] = useState(false)
  const [myOrders, setMyOrders] = useState<GuestOrder[]>([])
  const [myOrdersLoading, setMyOrdersLoading] = useState(false)
  const [myOrdersError, setMyOrdersError] = useState('')
  const [menuChanges, setMenuChanges] = useState<MenuChange[]>([])
  const [offline, setOffline] = useState(false)
  const [removedItem, setRemovedItem] = useState<GuestCartItem | null>(null)
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({})
  const cartButtonRef = useRef<HTMLButtonElement>(null)
  const cartDialogRef = useRef<HTMLElement>(null)
  const ordersButtonRef = useRef<HTMLButtonElement>(null)
  const ordersDialogRef = useRef<HTMLElement>(null)
  const undoTimerRef = useRef<number | null>(null)

  const applySession = useCallback((stored: GuestSession | null) => {
    const source = stored ?? emptyGuestSession()
    const cart = source.cart.filter((item) => productById.has(item.productId))
    const removedCount = source.cart.length - cart.length
    const next = { ...source, cart, updatedAt: Date.now() }
    sessionRef.current = next
    setSession(next)
    setSessionReady(true)
    if (removedCount > 0) {
      setSessionNotice('Этого блюда уже нет, мы убрали его из заказа.')
      const storage = getGuestStorage()
      if (storage) writeGuestSession(storage, sessionKey, next, next.updatedAt)
    }
  }, [productById, sessionKey])

  useEffect(() => {
    const storage = getGuestStorage()
    const stored = storage ? readGuestSession(storage, sessionKey) : null
    const url = new URL(window.location.href)
    const orderAgain = url.searchParams.get('order_again') === '1'
    if (orderAgain && stored) {
      const clean = { ...stored, cart: [], customerNote: '', pendingRequestId: null, pendingRequestFingerprint: null }
      if (storage) writeGuestSession(storage, sessionKey, clean)
      url.searchParams.delete('order_again')
      window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
      applySession(clean)
    } else {
      applySession(stored)
      if (orderAgain) {
        url.searchParams.delete('order_again')
        window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
      }
    }
    return subscribeToGuestSession(sessionKey, () => {
      const latestStorage = getGuestStorage()
      applySession(latestStorage ? readGuestSession(latestStorage, sessionKey) : null)
    })
  }, [applySession, sessionKey])

  function updateSession(update: (current: GuestSession) => GuestSession) {
    const now = Date.now()
    const next = { ...update(sessionRef.current ?? emptyGuestSession(now)), updatedAt: now }
    sessionRef.current = next
    setSession(next)
    const storage = getGuestStorage()
    if (storage && !writeGuestSession(storage, sessionKey, next, now)) {
      setSessionNotice('Корзина сохранится, пока эта страница открыта.')
    }
  }

  useEffect(() => {
    const sync = () => setOffline(!navigator.onLine)
    sync()
    window.addEventListener('online', sync)
    window.addEventListener('offline', sync)
    return () => {
      window.removeEventListener('online', sync)
      window.removeEventListener('offline', sync)
    }
  }, [])

  const sessionValue = session ?? EMPTY_SESSION
  const cart = useMemo(() => Object.fromEntries(sessionValue.cart.flatMap((item) => {
    const product = productById.get(item.productId)
    return product ? [[product.id, { product, quantity: item.quantity, note: item.note }]] : []
  })), [productById, sessionValue.cart])
  const lines = Object.values(cart)
  const count = lines.reduce((sum, line) => sum + line.quantity, 0)
  const total = lines.reduce((sum, line) => sum + line.product.price_uzs * line.quantity, 0)
  const orderTokens = sessionValue.orders.map((order) => order.token).join(',')

  useEffect(() => {
    if (!orderTokens) {
      setMyOrders([])
      setMyOrdersError('')
      setMyOrdersLoading(false)
      return
    }
    let active = true
    let controller: AbortController | null = null
    const loadOrders = async () => {
      if (document.visibilityState !== 'visible') return
      controller?.abort()
      controller = new AbortController()
      setMyOrdersLoading(true)
      try {
        const params = new URLSearchParams({
          slug: menu.restaurant.slug,
          table: menu.table.table_number,
          tokens: orderTokens,
        })
        const response = await fetch('/api/restaurant/public/orders?' + params.toString(), { cache: 'no-store', signal: controller.signal })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error ?? 'Не удалось загрузить заказы')
        if (active) {
          const references = new Map(sessionValue.orders.map((order) => [order.token, order]))
          setMyOrders((data as Array<Record<string, unknown>>).map((order) => {
            const token = String(order.tracking_token)
            const reference = references.get(token)
            return {
              token,
              number: Number(order.order_number),
              createdAt: reference?.createdAt ?? String(order.created_at),
              status: String(order.status),
              payment_status: String(order.payment_status),
              payment_method: typeof order.payment_method === 'string' ? order.payment_method : null,
              total_uzs: Number(order.total_uzs),
            }
          }))
          setMyOrdersError('')
        }
      } catch (caught) {
        if (active && !(caught instanceof DOMException && caught.name === 'AbortError')) {
          setMyOrdersError(caught instanceof Error ? caught.message : 'Не удалось загрузить заказы')
        }
      } finally {
        if (active) setMyOrdersLoading(false)
      }
    }
    const onVisibility = () => { if (document.visibilityState === 'visible') void loadOrders() }
    void loadOrders()
    const timer = window.setInterval(() => { void loadOrders() }, 20000)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      active = false
      controller?.abort()
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [menu.restaurant.slug, menu.table.table_number, orderTokens, sessionValue.orders])

  useEffect(() => {
    if (!cartOpen && !myOrdersOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const dialog = cartOpen ? cartDialogRef.current : ordersDialogRef.current
    const focusable = dialog?.querySelectorAll<HTMLElement>(
      'button:not(:disabled), textarea, input, select, a[href]',
    )
    focusable?.[0]?.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setCartOpen(false)
        setMyOrdersOpen(false)
        return
      }
      if (event.key !== 'Tab') return
      const currentFocusable = dialog?.querySelectorAll<HTMLElement>(
        'button:not(:disabled), textarea, input, select, a[href]',
      )
      if (!currentFocusable?.length) return
      const first = currentFocusable[0]
      const last = currentFocusable[currentFocusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleKeyDown)
      const trigger = cartOpen ? cartButtonRef.current : ordersButtonRef.current
      if (trigger?.isConnected) trigger.focus()
      else document.getElementById('menu-search')?.focus()
    }
  }, [cartOpen, myOrdersOpen])

  const excludedAllergens = new Set(sessionValue.excludedAllergens.map((allergen) => allergen.toLocaleLowerCase('ru-RU')))
  const allergenOptions = Array.from(new Set(menu.categories.flatMap((category) => category.menu_products.flatMap((product) => product.allergens ?? []))))
  const visibleCategories = useMemo(() => menu.categories.map((category) => ({
    ...category,
    menu_products: category.menu_products.filter((product) => (
      (!query || (product.name + ' ' + (product.description ?? '') + ' ' + (product.ingredients ?? '')).toLocaleLowerCase('ru-RU').includes(query.trim().toLocaleLowerCase('ru-RU')))
      && !(product.allergens ?? []).some((allergen) => excludedAllergens.has(allergen.toLocaleLowerCase('ru-RU')))
    )),
  })).filter((category) => category.menu_products.length > 0), [menu.categories, query, sessionValue.excludedAllergens])

  useEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>('.rm-category'))
    if (!sections.length || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver((entries) => {
      const firstVisible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
      if (firstVisible) setSelectedCategory(firstVisible.target.id.replace('category-', ''))
    }, { rootMargin: '-145px 0px -68% 0px' })
    sections.forEach((section) => observer.observe(section))
    return () => observer.disconnect()
  }, [visibleCategories])

  function change(product: PublicProduct, delta: number) {
    if (!sessionReady || busy) return
    const current = sessionRef.current ?? emptyGuestSession()
    if (current.pendingRequestId) {
      setError('Сначала повторите отправку прошлого заказа: это защитит от дубля.')
      return
    }
    const existing = current.cart.find((item) => item.productId === product.id)
    const quantity = (existing?.quantity ?? 0) + delta
    const nextCart = current.cart.filter((item) => item.productId !== product.id)
    if (quantity <= 0 && existing) {
      const removed = { ...existing }
      setRemovedItem(removed)
      if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current)
      undoTimerRef.current = window.setTimeout(() => setRemovedItem(null), 5000)
      toast('Убрано', { desc: 'Нажмите «Отменить», чтобы вернуть блюдо.', duration: 5000 })
    }
    if (quantity > 0) nextCart.push({ productId: product.id, quantity, note: existing?.note ?? '' })
    updateSession((sessionValue) => ({ ...sessionValue, cart: nextCart, pendingRequestId: null, pendingRequestFingerprint: null }))
    haptic('LIGHT')
  }

  function updateItemNote(productId: string, value: string) {
    const current = sessionRef.current ?? emptyGuestSession()
    if (current.pendingRequestId) {
      setError('Сначала повторите отправку прошлого заказа, затем меняйте состав.')
      return
    }
    updateSession((sessionValue) => ({
      ...sessionValue,
      cart: sessionValue.cart.map((item) => item.productId === productId ? { ...item, note: value.slice(0, 240) } : item),
    }))
  }

  function toggleAllergen(allergen: string) {
    updateSession((current) => ({
      ...current,
      excludedAllergens: current.excludedAllergens.includes(allergen)
        ? current.excludedAllergens.filter((item) => item !== allergen)
        : [...current.excludedAllergens, allergen],
    }))
  }

  function undoRemove() {
    if (!removedItem || !productById.has(removedItem.productId)) return
    updateSession((current) => ({
      ...current,
      cart: [...current.cart.filter((item) => item.productId !== removedItem.productId), removedItem],
    }))
    setRemovedItem(null)
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current)
  }

  async function clearCart() {
    if (!lines.length) return
    const accepted = await confirm({
      title: 'Очистить корзину?',
      text: 'Все выбранные блюда и пожелания будут удалены.',
      confirmLabel: 'Очистить',
      danger: true,
    })
    if (!accepted) return
    updateSession((current) => ({
      ...current,
      cart: [],
      customerNote: '',
      pendingRequestId: null,
      pendingRequestFingerprint: null,
    }))
    toast('Корзина очищена', { kind: 'success' })
  }

  async function submit() {
    if (!sessionReady || !lines.length || busy || offline) return
    setBusy(true)
    setError('')
    setMenuChanges([])
    const items = lines.map(({ product, quantity, note: itemNote }) => ({
      product_id: product.id,
      product_name: product.name,
      quantity,
      expected_unit_price_uzs: product.price_uzs,
      modifier_ids: [],
      note: itemNote,
    }))
    const customerNote = sessionValue.customerNote
    const fingerprint = JSON.stringify({ items, note: customerNote })
    const currentSession = sessionRef.current ?? emptyGuestSession()
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 15000)
    try {
      const clientRequestId = currentSession.pendingRequestFingerprint === fingerprint && currentSession.pendingRequestId
        ? currentSession.pendingRequestId
        : createRequestId()
      updateSession((value) => ({
        ...value,
        pendingRequestId: clientRequestId,
        pendingRequestFingerprint: fingerprint,
      }))
      const response = await fetch('/api/restaurant/public/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slug: menu.restaurant.slug,
          table: menu.table.table_number,
          items,
          note: customerNote,
          client_request_id: clientRequestId,
        }),
        signal: controller.signal,
      })
      const result = await response.json()
      if (!response.ok) {
        if (response.status < 500) {
          updateSession((value) => ({ ...value, pendingRequestId: null, pendingRequestFingerprint: null }))
        }
        if (result.code === 'MENU_CHANGED') {
          setMenuChanges(Array.isArray(result.changes) ? result.changes : [])
        } else {
          setError(result.error ?? 'Не удалось оформить заказ. Корзина сохранена.')
        }
        return
      }
      if (typeof result.tracking_token !== 'string' || !Number.isInteger(result.order_number)) {
        throw new Error('Ответ ресторана не получен. Нажмите «Повторить отправку».')
      }
      const newOrder: GuestOrderReference = {
        token: result.tracking_token,
        number: result.order_number,
        createdAt: new Date().toISOString(),
      }
      updateSession((value) => ({
        ...value,
        cart: [],
        customerNote: '',
        orders: [...value.orders.filter((order) => order.token !== newOrder.token), newOrder].slice(-30),
        pendingRequestId: null,
        pendingRequestFingerprint: null,
      }))
      haptic('MEDIUM')
      router.push('/restaurant/order/' + result.tracking_token)
    } catch (caught) {
      const timedOut = controller.signal.aborted
      setError(timedOut
        ? 'Связь слабая. Корзина сохранена — нажмите «Повторить отправку», чтобы не создать дубль.'
        : caught instanceof Error
          ? caught.message
          : 'Связь прервалась. Корзина сохранена — попробуйте ещё раз.')
    } finally {
      window.clearTimeout(timeout)
      setBusy(false)
    }
  }

  useEffect(() => () => {
    if (undoTimerRef.current) window.clearTimeout(undoTimerRef.current)
  }, [])

  const activeGuestOrder = myOrders.find((order) => !['completed', 'cancelled'].includes(order.status))
  const guestOrdersTotal = myOrders.reduce((sum, order) => sum + order.total_uzs, 0)
  const hasPendingOrder = Boolean(sessionValue.pendingRequestId)

  return (
    <main className={'rm-page' + (menu.restaurant.slug === 'plov-city' ? ' rm-page--national' : '')}>
      <header className="rm-head">
        {menu.restaurant.cover_url && (
          <div
            className="rm-cover"
            aria-hidden="true"
            style={{ backgroundImage: 'linear-gradient(180deg, rgba(14, 15, 17, .14), var(--bg)), url("' + menu.restaurant.cover_url + '")' }}
          />
        )}
        <div className="rm-head-main">
          <div className="rm-brand">
            {menu.restaurant.logo_url && !failedImages.logo
              ? <Image src={menu.restaurant.logo_url} alt="" width={48} height={48} unoptimized onError={() => setFailedImages((images) => ({ ...images, logo: true }))} />
              : <span className="rm-mark" aria-hidden="true">{menu.restaurant.name.slice(0, 1)}</span>}
            <span>Меню <i aria-hidden="true" /> Стол {menu.table.table_number}</span>
          </div>
          <h1>{menu.restaurant.name}</h1>
          {menu.restaurant.description && <p>{menu.restaurant.description}</p>}
          {menu.restaurant.address && (
            <div className="rm-address">
              <Icon name="branches" size={15} />
              <span>{menu.restaurant.address}</span>
            </div>
          )}
        </div>
      </header>

      <div className="rm-content">
        <div className="rm-table-actions">
          <span>Стол {menu.table.table_number}</span>
          <button ref={ordersButtonRef} type="button" onClick={() => setMyOrdersOpen(true)}>
            Мои заказы{sessionValue.orders.length > 0 ? ' · ' + sessionValue.orders.length : ''}
          </button>
        </div>
        {activeGuestOrder && (
          <button
            className="rm-active-order"
            type="button"
            onClick={() => router.push('/restaurant/order/' + activeGuestOrder.token)}
          >
            <span>Ваш заказ №{activeGuestOrder.number}</span>
            <strong>{GUEST_ORDER_STATUS[activeGuestOrder.status] ?? 'Статус обновляется'}</strong>
            <Icon name="chevronRight" size={18} />
          </button>
        )}
        {offline && <div className="rm-offline" role="status">Нет подключения. Корзина сохранена; отправка заказа возобновится после связи.</div>}
        {sessionNotice && <div className="rm-session-notice" role="status">{sessionNotice}</div>}
        {menuChanges.length > 0 && (
          <section className="rm-menu-changes" role="alert" aria-labelledby="menu-changes-title">
            <h2 id="menu-changes-title">Меню изменилось</h2>
            <p>Проверьте блюда и актуальную сумму. Заказ пока не отправлен.</p>
            <ul>
              {menuChanges.map((change) => (
                <li key={change.product_id}>
                  <strong>{change.name}</strong>
                  {change.available && Number.isInteger(change.previous_price_uzs) && Number.isInteger(change.current_price_uzs)
                    ? <span>Цена изменилась: было {formatUzs(change.previous_price_uzs!)} · стало {formatUzs(change.current_price_uzs!)}</span>
                    : <span>Блюдо больше недоступно — после обновления меню оно будет убрано из заказа.</span>}
                </li>
              ))}
            </ul>
            <button type="button" onClick={() => { setMenuChanges([]); router.refresh() }}>Проверить меню и сумму</button>
          </section>
        )}
        <div className="rm-search">
          <Icon name="search" size={18} />
          <label className="sr-only" htmlFor="menu-search">Найти блюдо</label>
          <input
            id="menu-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Найти блюдо или ингредиент"
            autoComplete="off"
          />
          {query && (
            <button className="rm-search-clear" onClick={() => setQuery('')} aria-label="Очистить поиск">
              <Icon name="close" size={16} />
            </button>
          )}
        </div>

        {allergenOptions.length > 0 && (
          <div className="rm-allergen-filters" role="group" aria-label="Фильтр по аллергенам">
            <strong>Без:</strong>
            {allergenOptions.map((allergen) => (
              <button
                key={allergen}
                type="button"
                aria-pressed={sessionValue.excludedAllergens.includes(allergen)}
                className={sessionValue.excludedAllergens.includes(allergen) ? 'is-selected' : ''}
                onClick={() => toggleAllergen(allergen)}
              >
                {allergen}
              </button>
            ))}
            <span>Состав уточняйте у официанта.</span>
          </div>
        )}

        {visibleCategories.length > 0 && (
          <nav className="rm-categories" aria-label="Категории меню">
            {visibleCategories.map((category) => (
              <button
                key={category.id}
                className={selectedCategory === category.id ? 'is-selected' : ''}
                aria-pressed={selectedCategory === category.id}
                onClick={() => {
                  setSelectedCategory(category.id)
                  document.getElementById('category-' + category.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }}
              >
                {category.name}
              </button>
            ))}
          </nav>
        )}

        <div className="rm-menu-list">
          {visibleCategories.map((category, categoryIndex) => (
            <section key={category.id} id={'category-' + category.id} className="rm-category">
              <div className="rm-category-heading">
                <h2>{category.name}</h2>
                {category.description && <p>{category.description}</p>}
              </div>
              <div className="rm-products">
                {category.menu_products.map((product, productIndex) => (
                  <article className="rm-product" key={product.id}>
                    {product.image_url && !failedImages[product.id]
                      ? <Image className="rm-product-image" src={product.image_url} alt="" width={640} height={420} sizes="(max-width: 760px) 112px, (max-width: 1100px) 45vw, 480px" loading={categoryIndex === 0 && productIndex < 2 ? 'eager' : 'lazy'} unoptimized onError={() => setFailedImages((images) => ({ ...images, [product.id]: true }))} />
                      : <div className="rm-product-placeholder" aria-hidden="true"><Icon name="restaurants" size={26} /></div>}
                    <div className="rm-product-info">
                      <div className="rm-product-top">
                        <h3>{product.name}</h3>
                        <div className="rm-product-tags">
                          {product.is_popular && <span className="is-popular">Хит</span>}
                          {!product.is_popular && product.is_new && <span className="is-new">Новинка</span>}
                        </div>
                      </div>
                      {product.description && <p>{product.description}</p>}
                      {product.ingredients && <p className="rm-product-ingredients">Состав: {product.ingredients}</p>}
                      {(product.allergens ?? []).length > 0 && (
                        <div className="rm-product-allergens" aria-label="Аллергены">
                          {product.allergens.map((allergen) => <span key={allergen}>{allergen}</span>)}
                        </div>
                      )}
                      <div className="rm-product-meta">
                        {[product.portion, product.preparation_minutes ? product.preparation_minutes + ' мин' : null]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                      <div className="rm-product-bottom">
                        <strong>{formatUzs(product.price_uzs)}</strong>
                        {cart[product.id]
                          ? (
                            <div className="rm-stepper" aria-label={product.name + ', ' + cart[product.id].quantity + ' шт.'}>
                              <button aria-label={'Убрать ' + product.name} onClick={() => change(product, -1)}>
                                <Icon name="minus" size={15} />
                              </button>
                              <span aria-live="polite">{cart[product.id].quantity}</span>
                              <button aria-label={'Добавить ' + product.name} onClick={() => change(product, 1)}>
                                <Icon name="plus" size={15} />
                              </button>
                            </div>
                          )
                          : (
                            <button className="rm-add" onClick={() => change(product, 1)}>
                              <Icon name="plus" size={15} />
                              <span>Добавить</span>
                            </button>
                          )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </section>
          ))}
          {!visibleCategories.length && (
            <div className="rm-empty" role="status">
              <Icon name="search" size={20} />
              <strong>{query ? 'Ничего не найдено' : 'Меню скоро появится'}</strong>
              <span>{query ? 'Попробуйте другое название или ингредиент.' : 'Пока в меню нет доступных блюд.'}</span>
              {query && <button onClick={() => setQuery('')}>Сбросить поиск</button>}
            </div>
          )}
        </div>
        <footer className="rm-footer">Меню и заказ от BirTapCard</footer>
      </div>

      {count > 0 && (
        <button className="rm-cart-bar" ref={cartButtonRef} onClick={() => setCartOpen(true)} aria-label={'Открыть заказ, ' + count + ' блюд, ' + formatUzs(total)}>
          <span className="rm-cart-count" aria-live="polite">{count}</span>
          <span>Открыть заказ</span>
          <strong>{formatUzs(total)}</strong>
          <Icon name="chevronRight" size={18} />
        </button>
      )}

      {removedItem && (
        <div className="rm-undo" role="status" aria-live="polite">
          <span>Убрано</span>
          <button type="button" onClick={undoRemove}>Отменить</button>
        </div>
      )}

      {cartOpen && (
        <div
          className="rm-overlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setCartOpen(false)
          }}
        >
          <section className="rm-cart" ref={cartDialogRef} role="dialog" aria-modal="true" aria-labelledby="cart-title">
            <div className="rm-cart-grip" aria-hidden="true" />
            <div className="rm-cart-head">
              <div>
                <h2 id="cart-title">Заказ для стола {menu.table.table_number}</h2>
                <p>{count} {count === 1 ? 'позиция' : count < 5 ? 'позиции' : 'позиций'} · стол {menu.table.table_number}</p>
              </div>
              <div className="rm-cart-head-actions">
                {lines.length > 0 && <button type="button" className="rm-cart-clear" disabled={busy || hasPendingOrder} onClick={() => void clearCart()}>Очистить</button>}
                <button className="rm-cart-close" aria-label="Закрыть корзину" onClick={() => setCartOpen(false)}><Icon name="close" size={19} /></button>
              </div>
            </div>
            <div className="rm-cart-lines">
              {!lines.length && <div className="rm-cart-empty"><Icon name="restaurants" size={21} /><span>В заказе пока нет блюд.</span><button onClick={() => setCartOpen(false)}>Вернуться к меню</button></div>}
              {lines.map(({ product, quantity, note: itemNote }) => (
                <div className="rm-cart-line" key={product.id}>
                  <div>
                    <strong>{product.name}</strong>
                    <small>{formatUzs(product.price_uzs)} за шт.</small>
                    <label className="rm-line-note" htmlFor={'note-' + product.id}>Пожелание к блюду</label>
                    <textarea
                      id={'note-' + product.id}
                      value={itemNote}
                      onChange={(event) => updateItemNote(product.id, event.target.value)}
                      maxLength={240}
                      placeholder="Например, без лука"
                      disabled={busy || hasPendingOrder}
                    />
                  </div>
                  <div className="rm-cart-line-end">
                    <div className="rm-stepper">
                      <button aria-label={'Уменьшить количество ' + product.name} disabled={busy || hasPendingOrder} onClick={() => change(product, -1)}>
                        <Icon name="minus" size={14} />
                      </button>
                      <span aria-live="polite">{quantity}</span>
                      <button aria-label={'Добавить ' + product.name} disabled={busy || hasPendingOrder} onClick={() => change(product, 1)}>
                        <Icon name="plus" size={14} />
                      </button>
                    </div>
                    <strong>{formatUzs(product.price_uzs * quantity)}</strong>
                  </div>
                </div>
              ))}
            </div>
            <label className="rm-note">
              Комментарий к заказу
              <textarea
                value={sessionValue.customerNote}
                onChange={(event) => updateSession((current) => ({ ...current, customerNote: event.target.value.slice(0, 1000) }))}
                maxLength={1000}
                placeholder="Например, позовите перед подачей"
                disabled={busy || hasPendingOrder}
              />
            </label>
            {error && <p className="rm-error" role="alert">{error}</p>}
            <div className="rm-cart-total"><span>Итого</span><strong>{formatUzs(total)}</strong></div>
            <button className="rm-submit" disabled={busy || !lines.length || offline || !sessionReady} onClick={() => void submit()}>
              {busy
                ? <><span className="rm-spinner" aria-hidden="true" />Отправляем заказ…</>
                : hasPendingOrder
                  ? 'Повторить отправку'
                  : 'Подтвердить заказ'}
            </button>
            <p className="rm-payment-note">Оплата — официанту или на кассе</p>
            {hasPendingOrder && <p className="rm-retry-note">Не меняйте заказ до повторной отправки — сервер проверит прежний запрос и не создаст дубль.</p>}
          </section>
        </div>
      )}

      {myOrdersOpen && (
        <div className="rm-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setMyOrdersOpen(false) }}>
          <section className="rm-orders-sheet" ref={ordersDialogRef} role="dialog" aria-modal="true" aria-labelledby="my-orders-title">
            <div className="rm-cart-grip" aria-hidden="true" />
            <div className="rm-cart-head">
              <div>
                <h2 id="my-orders-title">Мои заказы · стол {menu.table.table_number}</h2>
                <p>Заказы с этого устройства за последние 12 часов</p>
              </div>
              <button className="rm-cart-close" aria-label="Закрыть список заказов" onClick={() => setMyOrdersOpen(false)}><Icon name="close" size={19} /></button>
            </div>
            {myOrdersLoading && <p className="rm-orders-state" role="status">Обновляем статусы…</p>}
            {myOrdersError && <p className="rm-orders-error" role="alert">{myOrdersError}</p>}
            {!sessionValue.orders.length && (
              <div className="rm-cart-empty">
                <Icon name="restaurants" size={21} />
                <span>Здесь появятся заказы, отправленные с этого устройства.</span>
              </div>
            )}
            {sessionValue.orders.length > 0 && !myOrders.length && !myOrdersLoading && (
              <p className="rm-orders-state">Не удалось загрузить статусы. Проверьте связь и попробуйте снова.</p>
            )}
            <div className="rm-guest-orders">
              {myOrders.map((order) => (
                <button key={order.token} type="button" onClick={() => router.push('/restaurant/order/' + order.token)}>
                  <span><strong>Заказ №{order.number}</strong><small>{new Date(order.createdAt).toLocaleString('ru-RU', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</small></span>
                  <span><strong>{GUEST_ORDER_STATUS[order.status] ?? 'Статус обновляется'}</strong><small>{formatUzs(order.total_uzs)}</small></span>
                  <Icon name="chevronRight" size={17} />
                </button>
              ))}
            </div>
            {myOrders.length > 0 && <div className="rm-orders-total"><span>Всего по столу</span><strong>{formatUzs(guestOrdersTotal)}</strong></div>}
            <button className="rm-orders-menu" type="button" onClick={() => setMyOrdersOpen(false)}>Вернуться к меню</button>
          </section>
        </div>
      )}
    </main>
  )
}
