import { afterEach, describe, expect, it, vi } from 'vitest'
import { clearGuestCart, getGuestSession, saveGuestCart } from '../../lib/restaurant/guest-session'

const TTL = 12 * 60 * 60 * 1000

function memoryStorage(initial: Record<string, string> = {}) {
  const values = { ...initial }
  return {
    values,
    getItem: (key: string) => values[key] ?? null,
    setItem: (key: string, value: string) => { values[key] = value },
    removeItem: (key: string) => { delete values[key] },
  }
}

function installStorage(storage: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>) {
  vi.stubGlobal('window', { localStorage: storage, dispatchEvent: vi.fn() })
  vi.stubGlobal('CustomEvent', class { constructor(_type: string, _options: unknown) {} })
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('guest session storage', () => {
  it('keeps sessions separate by restaurant and table', () => {
    const storage = memoryStorage({
      'rm:v1:plov-city:1': JSON.stringify({ cart: { osh: { productId: 'osh', quantity: 1 } }, updatedAt: Date.now() }),
      'rm:v1:plov-city:2': JSON.stringify({ cart: { choy: { productId: 'choy', quantity: 2 } }, updatedAt: Date.now() }),
    })
    installStorage(storage)

    expect(getGuestSession('plov-city', '1').cart).toHaveProperty('osh')
    expect(getGuestSession('plov-city', '2').cart).toHaveProperty('choy')
    expect(getGuestSession('other-restaurant', '1').cart).toEqual({})
  })

  it('restores a valid session before its 12-hour TTL', () => {
    vi.useFakeTimers()
    vi.setSystemTime(1000 + TTL - 1)
    const storage = memoryStorage({
      'rm:v1:plov-city:1': JSON.stringify({ cart: { osh: { productId: 'osh', quantity: 2, note: 'Без лука' } }, updatedAt: 1000 }),
    })
    installStorage(storage)

    expect(getGuestSession('plov-city', '1').cart.osh.quantity).toBe(2)
  })

  it('expires and removes a session after 12 hours', () => {
    vi.useFakeTimers()
    vi.setSystemTime(1001 + TTL)
    const key = 'rm:v1:plov-city:1'
    const storage = memoryStorage({ [key]: JSON.stringify({ cart: { osh: { productId: 'osh', quantity: 1 } }, updatedAt: 1000 }) })
    installStorage(storage)

    expect(getGuestSession('plov-city', '1').cart).toEqual({})
    expect(storage.values[key]).toBeUndefined()
  })

  it('clears damaged JSON and returns an empty session', () => {
    const key = 'rm:v1:plov-city:1'
    const storage = memoryStorage({ [key]: '{bad json' })
    installStorage(storage)

    expect(getGuestSession('plov-city', '1').cart).toEqual({})
    expect(storage.values[key]).toBeUndefined()
  })

  it('handles private-mode storage failures without throwing', () => {
    const blockedStorage = {
      getItem: () => { throw new Error('private storage is blocked') },
      setItem: () => { throw new Error('private storage is blocked') },
      removeItem: () => { throw new Error('private storage is blocked') },
    }
    installStorage(blockedStorage)

    expect(() => getGuestSession('plov-city', '1')).not.toThrow()
    expect(() => saveGuestCart('plov-city', '1', { osh: { productId: 'osh', quantity: 1 } })).not.toThrow()
    expect(() => clearGuestCart('plov-city', '1')).not.toThrow()
  })

  it('persists only the typed session data, without personal details', () => {
    vi.useFakeTimers()
    vi.setSystemTime(5000)
    const storage = memoryStorage()
    installStorage(storage)
    saveGuestCart('plov-city', '1', { osh: { productId: 'osh', quantity: 2, note: 'без лука' } })

    const saved = JSON.parse(storage.values['rm:v1:plov-city:1'])
    expect(saved.cart.osh.note).toBe('без лука')
    expect(saved).not.toHaveProperty('name')
    expect(saved).not.toHaveProperty('phone')
    expect(saved.updatedAt).toBe(5000)
  })
})
