import { describe, expect, it } from 'vitest'
import {
  buildWeeklyMenu,
  dayHasMeals,
  getWeekdayInTimeZone,
  parseWeeklyCategorySlug,
} from '../../lib/restaurant/weekly-menu'
import { getVenueMenuMode, venueAcceptsOrders } from '../../lib/restaurant/venue-modes'
import type { PublicCategory, PublicProduct } from '../../lib/restaurant/types'

function product(id: string, name: string): PublicProduct {
  return {
    id,
    category_id: '',
    name,
    slug: id,
    description: null,
    ingredients: null,
    allergens: [],
    portion: null,
    image_url: null,
    price_uzs: 0,
    preparation_minutes: null,
    is_popular: false,
    is_new: false,
    available: true,
    product_modifier_groups: [],
  }
}

function category(slug: string, products: PublicProduct[]): PublicCategory {
  return { id: slug, name: slug, slug, description: null, sort_order: 0, menu_products: products }
}

describe('getWeekdayInTimeZone', () => {
  it('uses the Tashkent wall clock, not UTC', () => {
    // Sunday 20:30 UTC is already Monday 01:30 in Tashkent (UTC+5).
    const lateSundayUtc = new Date('2026-12-13T20:30:00Z')
    expect(getWeekdayInTimeZone(lateSundayUtc, 'UTC')).toBe(7)
    expect(getWeekdayInTimeZone(lateSundayUtc, 'Asia/Tashkent')).toBe(1)
  })

  it('maps every day of a week to ISO numbers 1..7', () => {
    const days = Array.from({ length: 7 }, (_, offset) =>
      getWeekdayInTimeZone(new Date(Date.UTC(2026, 11, 14 + offset, 7)), 'Asia/Tashkent'),
    )
    expect(days).toEqual([1, 2, 3, 4, 5, 6, 7])
  })
})

describe('parseWeeklyCategorySlug', () => {
  it('reads day and meal from the slug', () => {
    expect(parseWeeklyCategorySlug('mon-breakfast')).toEqual({ weekday: 1, meal: 'breakfast' })
    expect(parseWeeklyCategorySlug('sat-sides')).toEqual({ weekday: 6, meal: 'sides' })
    expect(parseWeeklyCategorySlug('sun-dinner')).toEqual({ weekday: 7, meal: 'dinner' })
  })

  it('ignores ordinary category slugs', () => {
    expect(parseWeeklyCategorySlug('drinks')).toBeNull()
    expect(parseWeeklyCategorySlug('monday-lunch')).toBeNull()
    expect(parseWeeklyCategorySlug('mon-brunch')).toBeNull()
  })
})

describe('buildWeeklyMenu', () => {
  it('places dishes on their day and meal and keeps other categories as extras', () => {
    const menu = buildWeeklyMenu([
      category('mon-breakfast', [product('omlet', 'Омлет'), product('baursaki', 'Баурсаки')]),
      category('sat-lunch', [product('kotlety', 'Котлеты')]),
      category('sat-sides', [product('grechka', 'Гречка'), product('ris', 'Рис')]),
      category('drinks', [product('tea', 'Чай')]),
      category('tue-dinner', []),
    ])

    expect(menu.days).toHaveLength(7)
    expect(menu.days[0].meals.breakfast.map((dish) => dish.name)).toEqual(['Омлет', 'Баурсаки'])
    expect(menu.days[5].meals.lunch.map((dish) => dish.name)).toEqual(['Котлеты'])
    expect(menu.days[5].meals.sides.map((dish) => dish.name)).toEqual(['Гречка', 'Рис'])
    expect(menu.extras.map((entry) => entry.slug)).toEqual(['drinks'])
    expect(dayHasMeals(menu.days[0])).toBe(true)
    expect(dayHasMeals(menu.days[1])).toBe(false)
  })
})

describe('venue menu modes', () => {
  it('keeps ordering on by default and off for the Diamond Infinity weekly menu', () => {
    expect(getVenueMenuMode('plov-city')).toBe('order')
    expect(venueAcceptsOrders('bella-italia')).toBe(true)
    expect(getVenueMenuMode('diamond-infinity')).toBe('weekly-view')
    expect(venueAcceptsOrders('diamond-infinity')).toBe(false)
  })
})
