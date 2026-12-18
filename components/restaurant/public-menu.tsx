'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Icon } from '@/components/ui/icons'
import type {
  PublicProduct,
  PublicRestaurantMenu,
  GuestOrderSummary,
} from '@/lib/restaurant/types'
import {
  KNOWN_ALLERGENS,
} from '@/lib/restaurant/types'
import {
  formatMenuItemCount,
  formatMenuPrice,
  getMenuAllergenLabel,
  getMenuCategoryName,
  getMenuProductDescription,
  getMenuProductName,
  getMenuStatus,
  localizeMenuPortion,
  MENU_COPY,
  normalizeMenuSearch,
  type MenuLanguage,
} from '@/lib/restaurant/menu-language'
import {
  getGuestSession,
  saveGuestCart,
  clearGuestCart,
  saveGuestAllergenFilters,
  addGuestOrder,
  getActiveOrderForBanner,
} from '@/lib/restaurant/guest-session'
import { getVenueProfile, resolveVenueLanguage } from '@/lib/restaurant/venue-profiles'

type CartLine = { product: PublicProduct; quantity: number; note?: string }

export default function RestaurantMenu({ menu }: { menu: PublicRestaurantMenu }) {
  const router = useRouter()
  const slug = menu.restaurant.slug
  const tableNumber = menu.table.table_number
  const profile = getVenueProfile(slug)
  const [language, setLanguage] = useState<MenuLanguage>(profile.defaultLanguage)
  const activeLanguage: MenuLanguage = profile.languages.includes(language) ? language : profile.defaultLanguage
  const copy = MENU_COPY[activeLanguage]
  const menuPrice = (amount: number) => formatMenuPrice(amount, activeLanguage)
  const productName = (product: PublicProduct) => getMenuProductName(product, activeLanguage)
  const categoryName = (category: (typeof menu.categories)[number]) => getMenuCategoryName(category, activeLanguage)
  const productDescription = (product: PublicProduct) => getMenuProductDescription(product, activeLanguage)
  const productPortion = (product: PublicProduct) => localizeMenuPortion(product.portion, activeLanguage)

  const [cart, setCart] = useState<Record<string, CartLine>>({})
  const [selectedCategory, setSelectedCategory] = useState(menu.categories[0]?.id ?? '')
  const [query, setQuery] = useState('')
  const [generalNote, setGeneralNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [cartOpen, setCartOpen] = useState(false)
  const [waiterDemoNoticeOpen, setWaiterDemoNoticeOpen] = useState(false)
  const [ordersSheetOpen, setOrdersSheetOpen] = useState(false)
  const [activeOrder, setActiveOrder] = useState<GuestOrderSummary | null>(null)
  const [allOrders, setAllOrders] = useState<GuestOrderSummary[]>([])
  const [selectedAllergens, setSelectedAllergens] = useState<string[]>([])
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({})

  // Detail sheet state
  const [detailProduct, setDetailProduct] = useState<PublicProduct | null>(null)
  const [detailNote, setDetailNote] = useState('')

  // Undo delete state
  const [undoDeletedItem, setUndoDeletedItem] = useState<{ id: string; line: CartLine } | null>(null)
  const undoTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Network state
  const [isOnline, setIsOnline] = useState(true)

  useEffect(() => {
    if (profile.languages.length < 2) return
    try {
      setLanguage(resolveVenueLanguage(profile, window.localStorage.getItem(`birtapcard:menu-language:${slug}`)))
    } catch {
      // Storage blocked (private mode): keep the venue's default language.
    }
  }, [slug])

  useEffect(() => {
    document.documentElement.lang = activeLanguage
  }, [activeLanguage])

  const cartButtonRef = useRef<HTMLButtonElement>(null)
  const cartDialogRef = useRef<HTMLElement>(null)
  const categoriesNavRef = useRef<HTMLElement>(null)

  // All available products flat map for quick lookup
  const productsMap = useMemo(() => {
    const map = new Map<string, PublicProduct>()
    for (const cat of menu.categories) {
      for (const prod of cat.menu_products) {
        map.set(prod.id, prod)
      }
    }
    return map
  }, [menu.categories])

  // Initialize guest session and load cart & active orders
  useEffect(() => {
    const session = getGuestSession(slug, tableNumber)
    setActiveOrder(getActiveOrderForBanner(slug, tableNumber))
    setAllOrders(session.activeOrders)
    setSelectedAllergens(session.activeAllergenFilters)

    // Reconstruct valid cart lines
    const restoredCart: Record<string, CartLine> = {}
    for (const [prodId, item] of Object.entries(session.cart)) {
      const prod = productsMap.get(prodId)
      if (prod && prod.available) {
        restoredCart[prodId] = {
          product: prod,
          quantity: item.quantity,
          note: item.note,
        }
      }
    }
    setCart(restoredCart)

    // Sync across tabs & storage changes
    const onSessionChange = (e: Event) => {
      const customEvent = e as CustomEvent
      if (customEvent.detail?.slug === slug && customEvent.detail?.table === tableNumber) {
        setActiveOrder(getActiveOrderForBanner(slug, tableNumber))
        setAllOrders(customEvent.detail.session.activeOrders || [])
      }
    }

    const onOnline = () => setIsOnline(true)
    const onOffline = () => setIsOnline(false)

    window.addEventListener('guest-session-change', onSessionChange)
    window.addEventListener('online', onOnline)
    window.addEventListener('offline', onOffline)

    if (typeof navigator !== 'undefined') {
      setIsOnline(navigator.onLine)
    }

    return () => {
      window.removeEventListener('guest-session-change', onSessionChange)
      window.removeEventListener('online', onOnline)
      window.removeEventListener('offline', onOffline)
    }
  }, [slug, tableNumber, productsMap])

  // Save cart to localStorage whenever it changes
  function updateCartState(newCart: Record<string, CartLine>) {
    setCart(newCart)
    const serialized: Record<string, { productId: string; quantity: number; note?: string }> = {}
    for (const [id, line] of Object.entries(newCart)) {
      serialized[id] = {
        productId: line.product.id,
        quantity: line.quantity,
        note: line.note,
      }
    }
    saveGuestCart(slug, tableNumber, serialized)
  }

  // Accessibility & modal focus trap for cart
  useEffect(() => {
    if (!cartOpen) return
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setCartOpen(false)
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [cartOpen])

  const lines = Object.values(cart)
  const count = lines.reduce((sum, line) => sum + line.quantity, 0)
  const total = lines.reduce((sum, line) => sum + line.product.price_uzs * line.quantity, 0)

  // Allergen toggle with haptic feedback
  function toggleAllergen(id: string) {
    const isRemoving = selectedAllergens.includes(id)
    const next = isRemoving
      ? selectedAllergens.filter((item) => item !== id)
      : [...selectedAllergens, id]
    setSelectedAllergens(next)
    saveGuestAllergenFilters(slug, tableNumber, next)
    // Haptic feedback
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try { navigator.vibrate(isRemoving ? 5 : 10) } catch {}
    }
  }

  // Filtering products by query and allergens
  const visibleCategories = useMemo(() => {
    return menu.categories
      .map((category) => ({
        ...category,
        menu_products: category.menu_products.filter((product) => {
          // Allergen exclusion filter
          if (selectedAllergens.length > 0 && product.allergens?.length) {
            const hasExcludedAllergen = product.allergens.some((a) =>
              selectedAllergens.includes(a.toLowerCase()),
            )
            if (hasExcludedAllergen) return false
          }
          // Search query
          if (!query) return true
          const searchHaystack = normalizeMenuSearch([
            product.name,
            getMenuProductName(product, activeLanguage),
            getMenuCategoryName(category, activeLanguage),
            product.description ?? '',
            getMenuProductDescription(product, activeLanguage) ?? '',
            product.ingredients ?? '',
          ].join(' '))
          const searchTerms = normalizeMenuSearch(query).split(/\s+/).filter(Boolean)
          return searchTerms.every((term) => searchHaystack.includes(term))
        }),
      }))
      .filter((category) => category.menu_products.length > 0)
  }, [menu.categories, query, selectedAllergens, activeLanguage])

  // Category scroll spy with auto-scroll for nav buttons
  useEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>('.rm-category'))
    if (!sections.length || !('IntersectionObserver' in window)) return
    const observer = new IntersectionObserver(
      (entries) => {
        const firstVisible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
        if (firstVisible) {
          const categoryId = firstVisible.target.id.replace('category-', '')
          setSelectedCategory(categoryId)
          // Auto-scroll the category button into view in the nav
          const navBtn = categoriesNavRef.current?.querySelector(`[data-category-id="${categoryId}"]`)
          if (navBtn) {
            navBtn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
          }
        }
      },
      { rootMargin: '-145px 0px -68% 0px' },
    )
    sections.forEach((section) => observer.observe(section))
    return () => observer.disconnect()
  }, [visibleCategories])

  function changeQuantity(product: PublicProduct, delta: number, customNote?: string) {
    const next = { ...cart }
    const currentLine = next[product.id]
    const quantity = (currentLine?.quantity ?? 0) + delta

    // Haptic feedback on quantity change
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        if (delta > 0) {
          navigator.vibrate(8) // Light tap for add
        } else if (quantity <= 0) {
          navigator.vibrate([10, 30, 10]) // Double tap for remove
        } else {
          navigator.vibrate(5) // Lighter tap for decrease
        }
      } catch {}
    }

    if (quantity <= 0) {
      if (currentLine) {
        setUndoDeletedItem({ id: product.id, line: currentLine })
        if (undoTimeoutRef.current) clearTimeout(undoTimeoutRef.current)
        undoTimeoutRef.current = setTimeout(() => setUndoDeletedItem(null), 4000)
      }
      delete next[product.id]
    } else {
      next[product.id] = {
        product,
        quantity,
        note: customNote !== undefined ? customNote : currentLine?.note,
      }
    }
    updateCartState(next)
  }

  function restoreDeletedItem() {
    if (!undoDeletedItem) return
    const next = { ...cart, [undoDeletedItem.id]: undoDeletedItem.line }
    updateCartState(next)
    setUndoDeletedItem(null)
    if (undoTimeoutRef.current) clearTimeout(undoTimeoutRef.current)
    // Haptic feedback for restore
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try { navigator.vibrate([10, 20, 10]) } catch {}
    }
  }

  function handleClearCart() {
    if (window.confirm(copy.clearConfirm)) {
      updateCartState({})
      clearGuestCart(slug, tableNumber)
    }
  }

  function openProductDetail(product: PublicProduct) {
    setDetailProduct(product)
    setDetailNote(cart[product.id]?.note ?? '')
  }

  async function submit() {
    if (!lines.length || busy || !isOnline) return
    setBusy(true)
    setError('')

    const clientRequestId = typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : undefined

    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 15000)

    try {
      const response = await fetch('/api/restaurant/public/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          slug,
          table: tableNumber,
          client_request_id: clientRequestId,
          items: lines.map(({ product, quantity, note }) => ({
            product_id: product.id,
            quantity,
            note: note || undefined,
            modifier_ids: [],
          })),
          note: generalNote,
        }),
      })

      clearTimeout(timeoutId)
      const result = await response.json()

      if (!response.ok) {
        throw new Error(copy.emptyError)
      }

      // Haptic celebration (A7)
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        try { navigator.vibrate([15, 60, 15]) } catch {}
      }

      // Save order to guest session
      addGuestOrder(slug, tableNumber, {
        token: result.tracking_token,
        orderNumber: result.order_number,
        totalUzs: result.total_uzs ?? total,
        createdAt: new Date().toISOString(),
        status: 'new',
      })

      // Clear local cart
      setCart({})

      // Seamless navigation without returning to cart on back
      router.replace('/restaurant/order/' + result.tracking_token)
    } catch (caught: unknown) {
      clearTimeout(timeoutId)
      if (caught instanceof Error && caught.name === 'AbortError') {
        setError(copy.connectionError)
      } else {
        setError(caught instanceof Error && caught.message === copy.emptyError ? copy.emptyError : copy.connectionError)
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <main
      lang={activeLanguage}
      className={'rm-page' + (profile.pageClass ? ' ' + profile.pageClass : '')}
    >
      {/* Офлайн баннер */}
      {!isOnline && (
        <div className="rm-offline-banner" role="alert">
          <Icon name="alert" size={16} />
          <span>{copy.offline}</span>
        </div>
      )}

      {/* Закреплённый баннер активного заказа (A1) */}
      {activeOrder && (
        <div className="rm-active-order-banner">
          <div className="rm-active-order-text">
            <span className="rm-live-pulse" />
            <span>
              {copy.order} №{activeOrder.orderNumber} · {getMenuStatus(activeOrder.status, activeLanguage)}
            </span>
          </div>
          <Link href={'/restaurant/order/' + activeOrder.token} className="rm-active-order-link">
            {copy.orderStatus} →
          </Link>
        </div>
      )}

      {/* Шапка меню */}
      <header className={'rm-head' + (profile.headClass ? ' ' + profile.headClass : '')}>
        {menu.restaurant.cover_url && (
          <div
            className="rm-cover"
            aria-hidden="true"
            style={{
              backgroundImage:
                'linear-gradient(180deg, rgba(14, 15, 17, .18), var(--bg)), url("' +
                menu.restaurant.cover_url +
                '")',
            }}
          />
        )}
        <div className="rm-head-main">
          <div className="rm-head-topline">
            <div className="rm-brand">
              {menu.restaurant.logo_url && !failedImages.logo ? (
                <Image
                  src={menu.restaurant.logo_url}
                  alt=""
                  width={48}
                  height={48}
                  unoptimized
                  onError={() => setFailedImages((img) => ({ ...img, logo: true }))}
                />
              ) : (
                <span className="rm-mark" aria-hidden="true">
                  {menu.restaurant.name.slice(0, 1)}
                </span>
              )}
              <span>{copy.menu} <i aria-hidden="true" /> {copy.table} {menu.table.table_number}</span>
            </div>
            {profile.languages.length > 1 && (
              <div className="rm-language-switch" role="group" aria-label={copy.language}>
                {profile.languages.map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-label={option === 'uz' ? 'O‘zbekcha' : option === 'ru' ? 'Русский' : 'English'}
                    aria-pressed={activeLanguage === option}
                    title={option === 'uz' ? 'O‘zbekcha' : option === 'ru' ? 'Русский' : 'English'}
                    onClick={() => {
                      setLanguage(option)
                      try {
                        window.localStorage.setItem(`birtapcard:menu-language:${slug}`, option)
                      } catch {
                        // Storage blocked: the choice still applies to this visit.
                      }
                    }}
                  >
                    {option === 'uz' ? 'O‘z' : option === 'ru' ? 'Рус' : 'Eng'}
                  </button>
                ))}
              </div>
            )}
          </div>
          <h1>{menu.restaurant.name}</h1>
          {menu.restaurant.description && (
            <p>
              {(activeLanguage !== 'ru' && profile.description[activeLanguage]) || menu.restaurant.description}
            </p>
          )}
          {menu.restaurant.address && (
            <div className="rm-address">
              <Icon name="branches" size={15} />
              <span>{menu.restaurant.address}</span>
            </div>
          )}

          {profile.waiterDemo && (
            <div className="rm-waiter-call">
              <button
                className="rm-waiter-call-button"
                type="button"
                onClick={() => setWaiterDemoNoticeOpen(true)}
                aria-expanded={waiterDemoNoticeOpen}
                aria-controls="waiter-demo-notice"
              >
                <Icon name="bell" size={17} />
                <span>{copy.callWaiter}</span>
              </button>
              {waiterDemoNoticeOpen && (
                <div className="rm-waiter-demo-notice" id="waiter-demo-notice" role="status" aria-live="polite">
                  <Icon name="info" size={16} />
                  <span>{copy.waiterDemoNotice}</span>
                  <button type="button" onClick={() => setWaiterDemoNoticeOpen(false)} aria-label={copy.close}>
                    <Icon name="close" size={15} />
                  </button>
                </div>
              )}
            </div>
          )}

          {allOrders.length > 0 && (
            <button
              className="rm-my-orders-btn"
              onClick={() => setOrdersSheetOpen(true)}
              aria-label={copy.myOrders}
            >
              <Icon name="clock" size={14} />
              <span>{copy.myOrders} ({allOrders.length})</span>
            </button>
          )}
        </div>
      </header>

      <div className="rm-content">
        {/* Поиск блюд */}
        <div className="rm-search">
          <Icon name="search" size={18} />
          <label className="sr-only" htmlFor="menu-search">{copy.search}</label>
          <input
            id="menu-search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={copy.search}
            autoComplete="off"
          />
          {query && (
            <button
              className="rm-search-clear"
              onClick={() => setQuery('')}
              aria-label={copy.clearSearch}
            >
              <Icon name="close" size={16} />
            </button>
          )}
        </div>

        {/* Фильтр по аллергенам (A5) */}
        <div className="rm-allergens-bar" aria-label={copy.allergens}>
          <span className="rm-allergens-title">{copy.allergens}</span>
          <div className="rm-allergens-scroll">
            {KNOWN_ALLERGENS.map((item) => {
              const active = selectedAllergens.includes(item.id)
              return (
                <button
                  key={item.id}
                  type="button"
                  className={`rm-allergen-chip ${active ? 'is-active' : ''}`}
                  onClick={() => toggleAllergen(item.id)}
                  aria-pressed={active}
                >
                  <span aria-hidden="true">{item.icon}</span>
                  <span>{copy.allergensById[item.id]}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Навигация по категориям */}
        {visibleCategories.length > 0 && (
          <nav className="rm-categories" aria-label={copy.categories} ref={categoriesNavRef}>
            {visibleCategories.map((category) => (
              <button
                key={category.id}
                data-category-id={category.id}
                className={selectedCategory === category.id ? 'is-selected' : ''}
                aria-pressed={selectedCategory === category.id}
                onClick={(e) => {
                  setSelectedCategory(category.id)
                  // Scroll the category button into view in the nav
                  const btn = e.currentTarget
                  btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
                  // Scroll the category section into view
                  document
                    .getElementById('category-' + category.id)
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  // Light haptic feedback
                  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
                    try { navigator.vibrate(5) } catch {}
                  }
                }}
              >
                {categoryName(category)}
              </button>
            ))}
          </nav>
        )}

        {/* Список блюд по категориям */}
        <div className="rm-menu-list">
          {visibleCategories.map((category, categoryIndex) => (
            <section key={category.id} id={'category-' + category.id} className="rm-category">
              <div className="rm-category-heading">
                <h2>{categoryName(category)}</h2>
                {category.description && <p>{category.description}</p>}
              </div>
              <div className="rm-products">
                {category.menu_products.map((product, productIndex) => (
                  <article className="rm-product" key={product.id}>
                    <div
                      className="rm-product-clickable"
                      role="button"
                      tabIndex={0}
                      onClick={() => openProductDetail(product)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          openProductDetail(product)
                        }
                      }}
                      aria-label={productName(product)}
                    >
                      {product.image_url && !failedImages[product.id] ? (
                        <Image
                          className="rm-product-image"
                          src={product.image_url}
                          alt=""
                          width={640}
                          height={420}
                          sizes="(max-width: 760px) 112px, (max-width: 1100px) 45vw, 480px"
                          loading={categoryIndex === 0 && productIndex < 2 ? 'eager' : 'lazy'}
                          unoptimized
                          onError={() => setFailedImages((img) => ({ ...img, [product.id]: true }))}
                        />
                      ) : (
                        <div className="rm-product-placeholder" aria-hidden="true">
                          <Icon name="restaurants" size={26} />
                        </div>
                      )}
                    </div>

                    <div className="rm-product-info">
                      <div className="rm-product-top" onClick={() => openProductDetail(product)}>
                          <h3>{productName(product)}</h3>
                        <div className="rm-product-tags">
                          {product.is_popular && <span className="is-popular">{copy.popular}</span>}
                          {!product.is_popular && product.is_new && <span className="is-new">{copy.fresh}</span>}
                        </div>
                      </div>

                      {productDescription(product) && (
                        <p className="rm-product-desc" onClick={() => openProductDetail(product)}>
                          {productDescription(product)}
                        </p>
                      )}

                      <div className="rm-product-meta">
                        {[
                          productPortion(product),
                          product.preparation_minutes ? `${product.preparation_minutes} ${activeLanguage === 'en' ? 'min' : activeLanguage === 'uz' ? 'daq' : 'мин'}` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>

                      {product.allergens && product.allergens.length > 0 && (
                        <div className="rm-card-allergens">
                          {product.allergens.map((alg) => (
                            <span key={alg} className="rm-card-allergen-tag">
                              {getMenuAllergenLabel(alg as keyof typeof copy.allergenNames, activeLanguage)}
                            </span>
                          ))}
                        </div>
                      )}

                      <div className="rm-product-bottom">
                        <strong>{menuPrice(product.price_uzs)}</strong>
                        {cart[product.id] ? (
                          <div
                            className="rm-stepper"
                            aria-label={`${productName(product)}, ${cart[product.id].quantity}`}
                          >
                            <button
                              aria-label={`${copy.remove} ${productName(product)}`}
                              onClick={() => changeQuantity(product, -1)}
                            >
                              <Icon name="minus" size={15} />
                            </button>
                            <span aria-live="polite">{cart[product.id].quantity}</span>
                            <button
                              aria-label={`${copy.add} ${productName(product)}`}
                              onClick={() => changeQuantity(product, 1)}
                            >
                              <Icon name="plus" size={15} />
                            </button>
                          </div>
                        ) : (
                          <button
                            className="rm-add"
                            onClick={() => changeQuantity(product, 1)}
                          >
                            <Icon name="plus" size={15} />
                            <span>{copy.add}</span>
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
              <Icon name="search" size={24} />
              <strong>{query || selectedAllergens.length ? copy.noResults : copy.emptyMenu}</strong>
              <span>
                {query || selectedAllergens.length
                  ? copy.trySearch
                  : copy.noDishes}
              </span>
              {(query || selectedAllergens.length > 0) && (
                <button
                  className="rm-reset-btn"
                  onClick={() => {
                    setQuery('')
                    setSelectedAllergens([])
                    saveGuestAllergenFilters(slug, tableNumber, [])
                  }}
                >
                  {copy.resetFilters}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Дисклеймер об аллергенах */}
        <div className="rm-disclaimer">
          <Icon name="alert" size={15} />
          <span>{copy.allergenNotice}</span>
        </div>

        <footer className="rm-footer">
          <span>BirTapCard Restaurant Service</span>
          <small>{copy.quickOrder}</small>
        </footer>
      </div>

      {/* Всплывающий тост отмены удаления позиции */}
      {undoDeletedItem && (
        <div className="rm-undo-toast" role="status">
          <span>{copy.removed}: {productName(undoDeletedItem.line.product)}</span>
          <button onClick={restoreDeletedItem}>{copy.undo}</button>
        </div>
      )}

      {/* Плавающая кнопка корзины */}
      {count > 0 && (
        <button
          className="rm-cart-bar"
          ref={cartButtonRef}
          onClick={() => setCartOpen(true)}
          aria-label={`${copy.openOrder}, ${formatMenuItemCount(count, activeLanguage)}, ${menuPrice(total)}`}
        >
          <span className="rm-cart-count">{count}</span>
          <span className="rm-cart-bar-label">{copy.openOrder}</span>
          <strong>{menuPrice(total)}</strong>
          <Icon name="chevronRight" size={18} />
        </button>
      )}

      {/* Шторка корзины (A6) */}
      {cartOpen && (
        <div
          className="rm-overlay"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setCartOpen(false)
          }}
        >
          <section
            className="rm-cart"
            ref={cartDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="cart-title"
          >
            <div className="rm-cart-grip" aria-hidden="true" />
            <div className="rm-cart-head">
              <div>
                <h2 id="cart-title">{copy.cartTitle}</h2>
                <p>
                  {copy.table} <strong>{menu.table.table_number}</strong> · {formatMenuItemCount(count, activeLanguage)}
                </p>
              </div>
              <div className="rm-cart-head-actions">
                {lines.length > 0 && (
                  <button
                    className="rm-cart-clear-btn"
                    onClick={handleClearCart}
                    title={copy.clearCart}
                  >
                    {copy.clear}
                  </button>
                )}
                <button
                  className="rm-cart-close"
                  aria-label={copy.closeCart}
                  onClick={() => setCartOpen(false)}
                >
                  <Icon name="close" size={20} />
                </button>
              </div>
            </div>

            <div className="rm-cart-lines">
              {!lines.length && (
                <div className="rm-cart-empty">
                  <Icon name="restaurants" size={26} />
                  <span>{copy.cartEmpty}</span>
                  <button onClick={() => setCartOpen(false)}>{copy.backToMenu}</button>
                </div>
              )}
              {lines.map(({ product, quantity, note }) => (
                <div className="rm-cart-line" key={product.id}>
                  <div className="rm-cart-line-main">
                    <strong>{productName(product)}</strong>
                    <small>{menuPrice(product.price_uzs)} {copy.each}</small>
                    {note && <span className="rm-cart-line-note">«{note}»</span>}
                  </div>
                  <div className="rm-cart-line-end">
                    <div className="rm-stepper">
                      <button
                        aria-label={`${copy.remove} ${productName(product)}`}
                        onClick={() => changeQuantity(product, -1)}
                      >
                        <Icon name="minus" size={14} />
                      </button>
                      <span aria-live="polite">{quantity}</span>
                      <button
                        aria-label={`${copy.add} ${productName(product)}`}
                        onClick={() => changeQuantity(product, 1)}
                      >
                        <Icon name="plus" size={14} />
                      </button>
                    </div>
                    <strong>{menuPrice(product.price_uzs * quantity)}</strong>
                  </div>
                </div>
              ))}
            </div>

            {lines.length > 0 && (
              <>
                <label className="rm-note">
                  <span>{copy.orderNote}</span>
                  <textarea
                    value={generalNote}
                    onChange={(event) => setGeneralNote(event.target.value)}
                    maxLength={1000}
                    placeholder={copy.orderNotePlaceholder}
                  />
                </label>

                {error && (
                  <div className="rm-error-box" role="alert">
                    <p>{error}</p>
                    <button className="rm-retry-btn" onClick={submit}>
                      {copy.retry}
                    </button>
                  </div>
                )}

                <div className="rm-cart-table-badge">
                  <span>{copy.orderSentTo}</span>
                  <strong>{copy.table} {menu.table.table_number}</strong>
                </div>

                <div className="rm-cart-total">
                  <span>{copy.total}</span>
                  <strong>{menuPrice(total)}</strong>
                </div>

                <button
                  className="rm-submit"
                  disabled={busy || !lines.length || !isOnline}
                  onClick={submit}
                >
                  {busy ? (
                    <>
                      <span className="rm-spinner" aria-hidden="true" />
                      {copy.sending}
                    </>
                  ) : (
                    copy.sendOrder
                  )}
                </button>
                <p className="rm-payment-note">{copy.paymentNote}</p>
              </>
            )}
          </section>
        </div>
      )}

      {/* Шторка подробной информации о блюде (A4) */}
      {detailProduct && (
        <div
          className="rm-overlay"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDetailProduct(null)
          }}
        >
          <div className="rm-sheet rm-dish-detail-sheet" role="dialog" aria-modal="true">
            <div className="rm-sheet-grip" />
            <button
              className="rm-sheet-close"
              onClick={() => setDetailProduct(null)}
              aria-label={copy.close}
            >
              <Icon name="close" size={20} />
            </button>

            {detailProduct.image_url && (
              <div className="rm-detail-image-box">
                <Image
                  src={detailProduct.image_url}
                  alt={productName(detailProduct)}
                  width={640}
                  height={400}
                  unoptimized
                  className="rm-detail-image"
                />
              </div>
            )}

            <div className="rm-detail-body">
              <div className="rm-detail-header">
                <h2>{productName(detailProduct)}</h2>
                <strong className="rm-detail-price">{menuPrice(detailProduct.price_uzs)}</strong>
              </div>

              <div className="rm-detail-meta">
                {detailProduct.portion && <span>{copy.portion}: {productPortion(detailProduct)}</span>}
                {detailProduct.preparation_minutes && (
                  <span>{copy.preparation}: ~{detailProduct.preparation_minutes} {activeLanguage === 'en' ? 'min' : activeLanguage === 'uz' ? 'daq' : 'мин'}</span>
                )}
              </div>

              {productDescription(detailProduct) && (
                <p className="rm-detail-desc">{productDescription(detailProduct)}</p>
              )}

              {detailProduct.ingredients && (
                <div className="rm-detail-section">
                  <h4>{copy.ingredients}:</h4>
                  <p>{detailProduct.ingredients}</p>
                </div>
              )}

              {detailProduct.allergens && detailProduct.allergens.length > 0 && (
                <div className="rm-detail-section">
                  <h4>{copy.containsAllergens}:</h4>
                  <div className="rm-allergens-tags">
                    {detailProduct.allergens.map((alg) => (
                      <span key={alg} className="rm-allergen-tag">
                        {getMenuAllergenLabel(alg as keyof typeof copy.allergenNames, activeLanguage)}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div className="rm-detail-note-box">
                <label htmlFor="dish-note">{copy.dishNote}:</label>
                <input
                  id="dish-note"
                  value={detailNote}
                  onChange={(e) => setDetailNote(e.target.value)}
                  placeholder={copy.dishNotePlaceholder}
                  maxLength={240}
                />
              </div>

              <div className="rm-detail-actions">
                <button
                  className="rm-detail-add-btn"
                  onClick={() => {
                    changeQuantity(detailProduct, 1, detailNote)
                    setDetailProduct(null)
                  }}
                >
                  <Icon name="plus" size={17} />
                  <span>{copy.addAtPrice} · {menuPrice(detailProduct.price_uzs)}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Шторка «Мои заказы» (A2) */}
      {ordersSheetOpen && (
        <div
          className="rm-overlay"
          role="presentation"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setOrdersSheetOpen(false)
          }}
        >
          <div className="rm-sheet rm-orders-sheet" role="dialog" aria-modal="true">
            <div className="rm-sheet-grip" />
            <div className="rm-sheet-head">
              <h2>{copy.myOrdersTitle}</h2>
              <button
                className="rm-sheet-close"
                onClick={() => setOrdersSheetOpen(false)}
                aria-label={copy.close}
              >
                <Icon name="close" size={20} />
              </button>
            </div>

            <div className="rm-orders-list">
              {allOrders.map((ord) => (
                <article key={ord.token} className="rm-order-history-card">
                  <div className="rm-order-history-top">
                    <strong>{copy.order} №{ord.orderNumber}</strong>
                    <span className={`rt-status rt-status-${ord.status}`}>
                      {getMenuStatus(ord.status, activeLanguage)}
                    </span>
                  </div>
                  <div className="rm-order-history-info">
                    <span>{menuPrice(ord.totalUzs)}</span>
                    <time>{new Date(ord.createdAt).toLocaleTimeString(activeLanguage === 'uz' ? 'uz-UZ' : activeLanguage === 'ru' ? 'ru-RU' : 'en-GB', { hour: '2-digit', minute: '2-digit' })}</time>
                  </div>
                  <Link
                    href={`/restaurant/order/${ord.token}`}
                    className="rm-order-history-link"
                    onClick={() => setOrdersSheetOpen(false)}
                  >
                    {copy.openOrderDetails} →
                  </Link>
                </article>
              ))}
            </div>
          </div>
        </div>
      )}
    </main>
  )
}
