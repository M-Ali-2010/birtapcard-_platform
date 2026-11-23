export const GUEST_SESSION_TTL_MS = 12 * 60 * 60 * 1000
const SESSION_VERSION = 1
const ORDER_LIMIT = 30

export type GuestLanguage = 'ru' | 'uz' | 'en'

export type GuestCartItem = {
  productId: string
  quantity: number
  note: string
}

export type GuestOrderReference = {
  token: string
  number: number
  createdAt: string
}

export type GuestSession = {
  version: 1
  updatedAt: number
  cart: GuestCartItem[]
  orders: GuestOrderReference[]
  language: GuestLanguage
  excludedAllergens: string[]
  customerNote: string
  pendingRequestId: string | null
  pendingRequestFingerprint: string | null
}

export type GuestStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

type StorageTarget = Pick<Window, 'addEventListener' | 'removeEventListener'>

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

export function guestSessionKey(slug: string, tableNumber: string): string {
  return 'rm:v1:' + encodeURIComponent(slug) + ':' + encodeURIComponent(tableNumber)
}

export function emptyGuestSession(now = Date.now()): GuestSession {
  return {
    version: SESSION_VERSION,
    updatedAt: now,
    cart: [],
    orders: [],
    language: 'ru',
    excludedAllergens: [],
    customerNote: '',
    pendingRequestId: null,
    pendingRequestFingerprint: null,
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function cleanCart(value: unknown): GuestCartItem[] {
  if (!Array.isArray(value)) return []
  const unique = new Map<string, GuestCartItem>()
  for (const item of value.slice(0, 30)) {
    if (!isRecord(item) || typeof item.productId !== 'string' || !item.productId.trim()) continue
    if (!Number.isInteger(item.quantity) || Number(item.quantity) < 1 || Number(item.quantity) > 50) continue
    unique.set(item.productId, {
      productId: item.productId.slice(0, 100),
      quantity: Number(item.quantity),
      note: typeof item.note === 'string' ? item.note.trim().slice(0, 240) : '',
    })
  }
  return Array.from(unique.values())
}

function cleanOrders(value: unknown): GuestOrderReference[] {
  if (!Array.isArray(value)) return []
  const unique = new Map<string, GuestOrderReference>()
  for (const item of value.slice(-ORDER_LIMIT)) {
    if (!isRecord(item) || typeof item.token !== 'string' || !UUID_PATTERN.test(item.token)) continue
    if (!Number.isInteger(item.number) || Number(item.number) < 1) continue
    if (typeof item.createdAt !== 'string' || !Number.isFinite(Date.parse(item.createdAt))) continue
    unique.set(item.token, {
      token: item.token,
      number: Number(item.number),
      createdAt: item.createdAt,
    })
  }
  return Array.from(unique.values()).slice(-ORDER_LIMIT)
}

function cleanLanguage(value: unknown): GuestLanguage {
  return value === 'uz' || value === 'en' ? value : 'ru'
}

function cleanAllergens(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  return Array.from(new Set(value
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim().slice(0, 40))
    .filter(Boolean)))
    .slice(0, 20)
}

function removeQuietly(storage: GuestStorage, key: string) {
  try { storage.removeItem(key) } catch { /* Storage can be disabled in private mode. */ }
}

export function readGuestSession(storage: GuestStorage, key: string, now = Date.now()): GuestSession | null {
  let serialized: string | null
  try {
    serialized = storage.getItem(key)
  } catch {
    return null
  }
  if (!serialized) return null

  try {
    const value: unknown = JSON.parse(serialized)
    if (!isRecord(value) || value.version !== SESSION_VERSION || !Number.isFinite(value.updatedAt)) {
      removeQuietly(storage, key)
      return null
    }
    const updatedAt = Number(value.updatedAt)
    if (updatedAt > now + 5 * 60 * 1000 || now - updatedAt >= GUEST_SESSION_TTL_MS) {
      removeQuietly(storage, key)
      return null
    }
    return {
      version: SESSION_VERSION,
      updatedAt,
      cart: cleanCart(value.cart),
      orders: cleanOrders(value.orders),
      language: cleanLanguage(value.language),
      excludedAllergens: cleanAllergens(value.excludedAllergens),
      customerNote: typeof value.customerNote === 'string' ? value.customerNote.trim().slice(0, 1000) : '',
      pendingRequestId: typeof value.pendingRequestId === 'string' && UUID_PATTERN.test(value.pendingRequestId) ? value.pendingRequestId : null,
      pendingRequestFingerprint: typeof value.pendingRequestFingerprint === 'string' ? value.pendingRequestFingerprint.slice(0, 4000) : null,
    }
  } catch {
    removeQuietly(storage, key)
    return null
  }
}

export function writeGuestSession(storage: GuestStorage, key: string, session: GuestSession, now = Date.now()): boolean {
  const value: GuestSession = {
    version: SESSION_VERSION,
    updatedAt: now,
    cart: cleanCart(session.cart),
    orders: cleanOrders(session.orders),
    language: cleanLanguage(session.language),
    excludedAllergens: cleanAllergens(session.excludedAllergens),
    customerNote: typeof session.customerNote === 'string' ? session.customerNote.trim().slice(0, 1000) : '',
    pendingRequestId: typeof session.pendingRequestId === 'string' && UUID_PATTERN.test(session.pendingRequestId) ? session.pendingRequestId : null,
    pendingRequestFingerprint: typeof session.pendingRequestFingerprint === 'string' ? session.pendingRequestFingerprint.slice(0, 4000) : null,
  }
  try {
    storage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

export function getGuestStorage(): GuestStorage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage
  } catch {
    return null
  }
}

export function subscribeToGuestSession(
  key: string,
  onChange: () => void,
  target?: StorageTarget,
): () => void {
  const eventTarget = target ?? (typeof window === 'undefined' ? undefined : window)
  if (!eventTarget) return () => {}

  const listener = (event: Event) => {
    const storageEvent = event as StorageEvent
    if (storageEvent.key === key || storageEvent.key === null) onChange()
  }
  eventTarget.addEventListener('storage', listener)
  return () => eventTarget.removeEventListener('storage', listener)
}
