import type { PublicCategory, PublicProduct } from '@/lib/restaurant/types'

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7

export type MealKind = 'breakfast' | 'lunch' | 'sides' | 'dinner'

export const WEEKDAYS: readonly { id: Weekday; key: string; short: string; name: string }[] = [
  { id: 1, key: 'mon', short: 'Пн', name: 'Понедельник' },
  { id: 2, key: 'tue', short: 'Вт', name: 'Вторник' },
  { id: 3, key: 'wed', short: 'Ср', name: 'Среда' },
  { id: 4, key: 'thu', short: 'Чт', name: 'Четверг' },
  { id: 5, key: 'fri', short: 'Пт', name: 'Пятница' },
  { id: 6, key: 'sat', short: 'Сб', name: 'Суббота' },
  { id: 7, key: 'sun', short: 'Вс', name: 'Воскресенье' },
]

export const MEAL_LABELS: Record<MealKind, string> = {
  breakfast: 'Завтрак',
  lunch: 'Обед',
  sides: 'Гарниры',
  dinner: 'Ужин',
}

export type WeeklyDay = {
  weekday: Weekday
  meals: Record<MealKind, PublicProduct[]>
}

export type WeeklyMenu = {
  days: WeeklyDay[]
  /** Categories that do not follow the "<day>-<meal>" slug pattern; shown every day. */
  extras: PublicCategory[]
}

const SHORT_WEEKDAY_TO_ISO: Record<string, Weekday> = {
  Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7,
}

/** Weekday of `date` as seen on a wall clock in `timeZone` (servers run in UTC). */
export function getWeekdayInTimeZone(date: Date, timeZone = 'Asia/Tashkent'): Weekday {
  const short = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short' }).format(date)
  const weekday = SHORT_WEEKDAY_TO_ISO[short]
  if (!weekday) throw new Error(`Unexpected weekday "${short}"`)
  return weekday
}

const WEEKLY_SLUG = /^(mon|tue|wed|thu|fri|sat|sun)-(breakfast|lunch|sides|dinner)$/

export function parseWeeklyCategorySlug(slug: string): { weekday: Weekday; meal: MealKind } | null {
  const match = WEEKLY_SLUG.exec(slug)
  if (!match) return null
  const day = WEEKDAYS.find((entry) => entry.key === match[1])
  if (!day) return null
  return { weekday: day.id, meal: match[2] as MealKind }
}

export function buildWeeklyMenu(categories: PublicCategory[]): WeeklyMenu {
  const days: WeeklyDay[] = WEEKDAYS.map((day) => ({
    weekday: day.id,
    meals: { breakfast: [], lunch: [], sides: [], dinner: [] },
  }))
  const extras: PublicCategory[] = []

  for (const category of categories) {
    const parsed = parseWeeklyCategorySlug(category.slug)
    if (!parsed) {
      if (category.menu_products.length) extras.push(category)
      continue
    }
    days[parsed.weekday - 1].meals[parsed.meal].push(...category.menu_products)
  }

  return { days, extras }
}

export function dayHasMeals(day: WeeklyDay): boolean {
  return Object.values(day.meals).some((dishes) => dishes.length > 0)
}
