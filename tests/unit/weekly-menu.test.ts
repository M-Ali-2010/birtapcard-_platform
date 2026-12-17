import { describe, expect, it } from 'vitest'
import {
  buildWeeklyMenu,
  classifyWeeklyCategory,
  countWeeklyDishes,
  dayHasMeals,
  getWeekdayInTimeZone,
  splitDishLabel,
  type MealKind,
  type WeeklyMenu,
} from '../../lib/restaurant/weekly-menu'
import { getWeeklyFallbackMenu } from '../../lib/restaurant/weekly-fallback'
import { getVenueMenuMode, venueAcceptsOrders } from '../../lib/restaurant/venue-modes'
import type { PublicCategory, PublicProduct } from '../../lib/restaurant/types'
import { DIAMOND_INFINITY_ADMIN_CATEGORIES } from './fixtures/diamond-infinity-admin'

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

function category(slug: string, products: PublicProduct[], name = slug): PublicCategory {
  return { id: slug, name, slug, description: null, sort_order: 0, menu_products: products }
}

function names(menu: WeeklyMenu, weekday: number, meal: MealKind) {
  return menu.days[weekday - 1].meals[meal].map((dish) => dish.name)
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

  it('falls back to Tashkent time instead of throwing on an unknown time zone', () => {
    expect(getWeekdayInTimeZone(new Date('2026-12-13T20:30:00Z'), 'Not/AZone')).toBe(1)
  })
})

describe('reading day and meal from names', () => {
  it('reads the seed slugs and the admin-panel category names', () => {
    expect(classifyWeeklyCategory({ name: 'mon-breakfast', slug: 'mon-breakfast' })).toEqual({ weekday: 1, meal: 'breakfast' })
    expect(classifyWeeklyCategory({ name: 'Суббота: гарниры', slug: 'sat-sides' })).toEqual({ weekday: 6, meal: 'sides' })
    expect(classifyWeeklyCategory({ name: 'Понедельник', slug: 'item-9aa25639' })).toEqual({ weekday: 1, meal: null })
    expect(classifyWeeklyCategory({ name: 'ПОНЕДЕЛЬНИК Завтрак', slug: 'item-108b52f4' })).toEqual({ weekday: 1, meal: 'breakfast' })
    expect(classifyWeeklyCategory({ name: 'Yakshanba', slug: 'x' })).toEqual({ weekday: 7, meal: null })
    expect(classifyWeeklyCategory({ name: 'Напитки', slug: 'drinks' })).toEqual({ weekday: null, meal: null })
  })

  it('splits a meal label off the dish name in the usual spellings', () => {
    expect(splitDishLabel('(Завтрак) Омлет')).toEqual({ weekday: null, meal: 'breakfast', name: 'Омлет' })
    expect(splitDishLabel('Обед: Борщ')).toEqual({ weekday: null, meal: 'lunch', name: 'Борщ' })
    expect(splitDishLabel('УЖИН — кавоб')).toEqual({ weekday: null, meal: 'dinner', name: 'Кавоб' })
    expect(splitDishLabel('[Вторник, обед] Мастава')).toEqual({ weekday: 2, meal: 'lunch', name: 'Мастава' })
    expect(splitDishLabel('(Гарниры) Гречка, Макароны, Пюре и Рис')).toEqual({
      weekday: null, meal: 'sides', name: 'Гречка, Макароны, Пюре и Рис',
    })
  })

  it('leaves ordinary dish names alone', () => {
    expect(splitDishLabel('Ошу-орд').name).toBe('Ошу-орд')
    expect(splitDishLabel('Суп дня: борщ').name).toBe('Суп дня: борщ')
    expect(splitDishLabel('Каша на обед: овсяная').name).toBe('Каша на обед: овсяная')
    expect(splitDishLabel('(Новинка) Самса').name).toBe('(Новинка) Самса')
  })
})

describe('buildWeeklyMenu with the production admin-panel data', () => {
  const menu = buildWeeklyMenu(DIAMOND_INFINITY_ADMIN_CATEGORIES)

  it('gives every day of the week its breakfast, lunch and dinner', () => {
    for (const day of menu.days) {
      expect(day.meals.breakfast.length, `day ${day.weekday} breakfast`).toBeGreaterThan(0)
      expect(day.meals.lunch.length, `day ${day.weekday} lunch`).toBeGreaterThan(0)
      expect(day.meals.dinner.length, `day ${day.weekday} dinner`).toBeGreaterThan(0)
      expect(day.meals.other).toEqual([])
    }
    expect(menu.extras).toEqual([])
    expect(countWeeklyDishes(menu)).toBe(24)
  })

  it('shows dish names without the meal label and keeps photos and descriptions', () => {
    expect(names(menu, 1, 'breakfast')).toEqual(['Омлет', 'Баурсаки'])
    expect(names(menu, 1, 'lunch')).toEqual(['Борщ'])
    expect(names(menu, 1, 'dinner')).toEqual(['Кавоб'])
    expect(names(menu, 6, 'lunch')).toEqual(['Котлеты', 'Гуляш'])
    expect(names(menu, 6, 'sides')).toEqual(['Гречка, Макароны, Пюре и Рис'])
    const blinchiki = menu.days[6].meals.breakfast[0]
    expect(blinchiki.name).toBe('Блинчики с мясом либо творогом')
    expect(blinchiki.description).toContain('На выбор')
    expect(blinchiki.image_url).toMatch(/^https:\/\//)
  })

  it('files Wednesday lunch under lunch even though the database lists dinner first', () => {
    expect(names(menu, 3, 'lunch')).toEqual(['Суп из костей'])
    expect(names(menu, 3, 'dinner')).toEqual(['Самбуса'])
  })
})

describe('buildWeeklyMenu with other shapes', () => {
  it('reads the seed migration layout and keeps categories without a day as extras', () => {
    const menu = buildWeeklyMenu([
      category('mon-breakfast', [product('omlet', 'Омлет'), product('baursaki', 'Баурсаки')]),
      category('sat-lunch', [product('kotlety', 'Котлеты')]),
      category('sat-sides', [product('grechka', 'Гречка'), product('ris', 'Рис')]),
      category('drinks', [product('tea', 'Чай')], 'Напитки'),
      category('tue-dinner', []),
    ])

    expect(names(menu, 1, 'breakfast')).toEqual(['Омлет', 'Баурсаки'])
    expect(names(menu, 6, 'lunch')).toEqual(['Котлеты'])
    expect(names(menu, 6, 'sides')).toEqual(['Гречка', 'Рис'])
    expect(menu.extras.map((entry) => entry.name)).toEqual(['Напитки'])
    expect(dayHasMeals(menu.days[0])).toBe(true)
    expect(dayHasMeals(menu.days[1])).toBe(false)
  })

  it('still shows a dish filed under a day with no meal named', () => {
    const menu = buildWeeklyMenu([category('item-1', [product('a', 'Плов')], 'Пятница')])
    expect(names(menu, 5, 'other')).toEqual(['Плов'])
    expect(dayHasMeals(menu.days[4])).toBe(true)
  })

  it('does not repeat a dish entered twice for the same day and meal', () => {
    const menu = buildWeeklyMenu([
      category('item-1', [product('a', 'Омлет')], 'Понедельник Завтрак'),
      category('item-2', [product('b', '(Завтрак) омлет')], 'Понедельник'),
    ])
    expect(names(menu, 1, 'breakfast')).toEqual(['Омлет'])
  })

  it('survives missing or broken data', () => {
    expect(countWeeklyDishes(buildWeeklyMenu(null))).toBe(0)
    expect(countWeeklyDishes(buildWeeklyMenu([]))).toBe(0)
    const broken = { ...category('item-1', [], 'Понедельник'), menu_products: undefined } as unknown as PublicCategory
    const blank = category('item-2', [product('a', '   ')], 'Вторник')
    expect(countWeeklyDishes(buildWeeklyMenu([broken, blank]))).toBe(0)
  })
})

describe('built-in Diamond Infinity menu', () => {
  it('covers the whole week and keeps the link fields the QR code uses', () => {
    const fallback = getWeeklyFallbackMenu('diamond-infinity', '1')
    expect(fallback?.restaurant.slug).toBe('diamond-infinity')
    expect(fallback?.table.table_number).toBe('1')
    const menu = buildWeeklyMenu(fallback?.categories)
    for (const day of menu.days) {
      expect(day.meals.breakfast.length + day.meals.lunch.length + day.meals.dinner.length).toBeGreaterThanOrEqual(3)
    }
    expect(countWeeklyDishes(menu)).toBe(countWeeklyDishes(buildWeeklyMenu(DIAMOND_INFINITY_ADMIN_CATEGORIES)))
  })

  it('exists only for weekly-view venues', () => {
    expect(getWeeklyFallbackMenu('plov-city', '1')).toBeNull()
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
