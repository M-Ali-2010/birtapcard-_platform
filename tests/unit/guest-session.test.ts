import { describe, expect, it, vi } from 'vitest'
import {
  GUEST_SESSION_TTL_MS,
  emptyGuestSession,
  guestSessionKey,
  readGuestSession,
  subscribeToGuestSession,
  writeGuestSession,
  type GuestStorage,
} from '../../lib/restaurant/guest-session'

function memoryStorage(initial: Record<string, string> = {}): GuestStorage & { values: Record<string, string> } {
  const values = { ...initial }
  return {
    values,
    getItem: (key) => values[key] ?? null,
    setItem: (key, value) => { values[key] = value },
    removeItem: (key) => { delete values[key] },
  }
}

describe('guest session storage', () => {
  it('namespaces data by restaurant and table', () => {
    expect(guestSessionKey('bella-italia', '1')).not.toBe(guestSessionKey('bella-italia', '2'))
    expect(guestSessionKey('bella-italia', '1')).not.toBe(guestSessionKey('other-restaurant', '1'))
    expect(guestSessionKey('bella:italia', '1')).toContain('bella%3Aitalia')
  })

  it('restores a valid session before its 12-hour TTL', () => {
    const storage = memoryStorage()
    const key = guestSessionKey('bella-italia', '1')
    const session = {
      ...emptyGuestSession(1000),
      cart: [{ productId: 'pizza-1', quantity: 2, note: 'Без лука' }],
    }
    expect(writeGuestSession(storage, key, session, 2000)).toBe(true)
    expect(readGuestSession(storage, key, 2000 + GUEST_SESSION_TTL_MS - 1)?.cart).toEqual(session.cart)
  })

  it('expires and removes a session after 12 hours', () => {
    const storage = memoryStorage()
    const key = guestSessionKey('bella-italia', '1')
    writeGuestSession(storage, key, emptyGuestSession(1000), 1000)
    expect(readGuestSession(storage, key, 1000 + GUEST_SESSION_TTL_MS)).toBeNull()
    expect(storage.values[key]).toBeUndefined()
  })

  it('clears damaged JSON and starts fresh', () => {
    const key = guestSessionKey('bella-italia', '1')
    const storage = memoryStorage({ [key]: '{bad json' })
    expect(readGuestSession(storage, key)).toBeNull()
    expect(storage.values[key]).toBeUndefined()
  })

  it('handles storage access failures without throwing', () => {
    const blockedStorage: GuestStorage = {
      getItem: () => { throw new Error('private storage is blocked') },
      setItem: () => { throw new Error('private storage is blocked') },
      removeItem: () => { throw new Error('private storage is blocked') },
    }
    expect(readGuestSession(blockedStorage, 'key')).toBeNull()
    expect(writeGuestSession(blockedStorage, 'key', emptyGuestSession())).toBe(false)
  })

  it('sanitizes values and keeps no personal data', () => {
    const storage = memoryStorage()
    const key = guestSessionKey('bella-italia', '1')
    writeGuestSession(storage, key, {
      ...emptyGuestSession(),
      cart: [
        { productId: 'pizza-1', quantity: 2, note: '  без лука  ' },
        { productId: '', quantity: 1, note: '' },
        { productId: 'pizza-2', quantity: 80, note: '' },
      ],
      language: 'uz',
      excludedAllergens: [' молоко ', 'молоко', ''],
      orders: [{ token: 'e58334ab-3bdf-4bbc-8513-d5d06d6f73bb', number: 8, createdAt: new Date().toISOString() }],
    })
    const saved = JSON.parse(storage.values[key])
    expect(saved.cart).toEqual([{ productId: 'pizza-1', quantity: 2, note: 'без лука' }])
    expect(saved.language).toBe('uz')
    expect(saved.excludedAllergens).toEqual(['молоко'])
    expect(saved).not.toHaveProperty('name')
    expect(saved).not.toHaveProperty('phone')
  })

  it('notifies only for this session key or a cleared storage area', () => {
    const listeners = new Set<(event: Event) => void>()
    const target = {
      addEventListener: (_type: string, listener: (event: Event) => void) => listeners.add(listener),
      removeEventListener: (_type: string, listener: (event: Event) => void) => listeners.delete(listener),
    } as unknown as Window
    const changed = vi.fn()
    const stop = subscribeToGuestSession('rm:v1:restaurant:1', changed, target)
    const dispatch = (key: string | null) => {
      const event = { key } as StorageEvent
      for (const listener of listeners) listener(event)
    }
    dispatch('rm:v1:other:1')
    expect(changed).not.toHaveBeenCalled()
    dispatch('rm:v1:restaurant:1')
    dispatch(null)
    expect(changed).toHaveBeenCalledTimes(2)
    stop()
    expect(listeners.size).toBe(0)
  })
})
