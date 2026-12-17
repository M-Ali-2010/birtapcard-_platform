import type { PublicCategory, PublicProduct } from '@/lib/restaurant/types'

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7

/** `other` holds dishes that are filed under a day but name no meal; they still show on that day. */
export type MealKind = 'breakfast' | 'lunch' | 'sides' | 'snack' | 'dinner' | 'other'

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
  snack: 'Полдник',
  dinner: 'Ужин',
  other: 'Блюда дня',
}

export type WeeklyDay = {
  weekday: Weekday
  meals: Record<MealKind, PublicProduct[]>
}

export type WeeklyMenu = {
  days: WeeklyDay[]
  /** Categories with no weekday in their name, slug or dish labels; shown every day. */
  extras: PublicCategory[]
}

const SHORT_WEEKDAY_TO_ISO: Record<string, Weekday> = {
  Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7,
}

// Tashkent has had no daylight saving time since 1992, so UTC+5 is exact.
const TASHKENT_OFFSET_MS = 5 * 60 * 60 * 1000

/** Weekday of `date` as seen on a wall clock in `timeZone` (servers run in UTC). Never throws. */
export function getWeekdayInTimeZone(date: Date, timeZone = 'Asia/Tashkent'): Weekday {
  try {
    const short = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short' }).format(date)
    const weekday = SHORT_WEEKDAY_TO_ISO[short]
    if (weekday) return weekday
  } catch {
    // Runtime without full ICU time zone data: fall through to the fixed offset.
  }
  const utcDay = new Date(date.getTime() + TASHKENT_OFFSET_MS).getUTCDay()
  return (utcDay === 0 ? 7 : utcDay) as Weekday
}

/* ---------- Reading day and meal from whatever the admin typed ---------- */

// Whole words only: "shanba" must not match inside "dushanba".
const DAY_WORDS: Record<string, Weekday> = {
  // Russian
  понедельник: 1, пн: 1,
  вторник: 2, вт: 2,
  среда: 3, среду: 3, среды: 3, ср: 3,
  четверг: 4, чт: 4,
  пятница: 5, пятницу: 5, пятницы: 5, пт: 5,
  суббота: 6, субботу: 6, субботы: 6, сб: 6,
  воскресенье: 7, воскресенья: 7, вс: 7,
  // English (also the slugs written by the seed migration: mon-breakfast …)
  monday: 1, mon: 1,
  tuesday: 2, tue: 2, tues: 2,
  wednesday: 3, wed: 3,
  thursday: 4, thu: 4, thur: 4, thurs: 4,
  friday: 5, fri: 5,
  saturday: 6, sat: 6,
  sunday: 7, sun: 7,
  // Uzbek, Latin and Cyrillic
  dushanba: 1, душанба: 1,
  seshanba: 2, сешанба: 2,
  chorshanba: 3, чоршанба: 3,
  payshanba: 4, пайшанба: 4,
  juma: 5, жума: 5,
  shanba: 6, шанба: 6,
  yakshanba: 7, якшанба: 7,
}

// Stems match the start of a word, so "Завтраки", "обеда" and "Гарниры" all count.
const MEAL_STEMS: [string, MealKind][] = [
  ['завтрак', 'breakfast'], ['breakfast', 'breakfast'], ['nonushta', 'breakfast'], ['нонушта', 'breakfast'],
  ['обед', 'lunch'], ['lunch', 'lunch'], ['tushlik', 'lunch'], ['тушлик', 'lunch'],
  ['гарнир', 'sides'], ['side', 'sides'], ['garnish', 'sides'], ['garnir', 'sides'],
  ['полдник', 'snack'], ['перекус', 'snack'], ['snack', 'snack'],
  ['ужин', 'dinner'], ['dinner', 'dinner'], ['supper', 'dinner'], ['kechki', 'dinner'], ['кечки', 'dinner'],
]

// Words allowed inside a dish label besides day and meal names: "(Понедельник и вторник, обед)".
const LABEL_FILLERS = new Set(['и', 'на', 'в', 'and', 'va', 'ва', 'ovqat', 'овкат', 'овқат'])

function words(text: string): string[] {
  return text
    .toLocaleLowerCase('ru')
    .replace(/ё/g, 'е')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
}

function dayOfWord(word: string): Weekday | null {
  return DAY_WORDS[word] ?? null
}

function mealOfWord(word: string): MealKind | null {
  for (const [stem, meal] of MEAL_STEMS) {
    if (word.startsWith(stem)) return meal
  }
  return null
}

export type WeeklyLabel = { weekday: Weekday | null; meal: MealKind | null }

/** Finds the first weekday and the first meal named anywhere in `text`. */
export function readWeeklyLabel(text: string): WeeklyLabel {
  let weekday: Weekday | null = null
  let meal: MealKind | null = null
  for (const word of words(text)) {
    weekday ??= dayOfWord(word)
    meal ??= mealOfWord(word)
  }
  return { weekday, meal }
}

/** Day and meal of a category, from its name first (what the admin sees) and then its slug. */
export function classifyWeeklyCategory(category: Pick<PublicCategory, 'name' | 'slug'>): WeeklyLabel {
  const byName = readWeeklyLabel(category.name ?? '')
  const bySlug = readWeeklyLabel(category.slug ?? '')
  return { weekday: byName.weekday ?? bySlug.weekday, meal: byName.meal ?? bySlug.meal }
}

const BRACKET_LABEL = /^\s*[([{]\s*([^)\]}]{1,40}?)\s*[)\]}]\s*[:.,–—-]?\s*(.+)$/u
const SEPARATOR_LABEL = /^\s*([^:–—]{1,40}?)\s*(?::|–|—|\s-\s)\s*(.+)$/u

function strictLabel(label: string): WeeklyLabel | null {
  const labelWords = words(label)
  if (!labelWords.length) return null
  let weekday: Weekday | null = null
  let meal: MealKind | null = null
  for (const word of labelWords) {
    const day = dayOfWord(word)
    const kind = mealOfWord(word)
    if (day) weekday ??= day
    else if (kind) meal ??= kind
    else if (!LABEL_FILLERS.has(word)) return null
  }
  return weekday || meal ? { weekday, meal } : null
}

/**
 * Splits a leading day/meal label off a dish name: "(Завтрак) Омлет", "Обед: Борщ",
 * "[Понедельник, ужин] Кавоб". The label must consist only of day and meal words, so names
 * like "Ошу-орд" or "Суп дня: борщ" are left untouched.
 */
export function splitDishLabel(name: string): WeeklyLabel & { name: string } {
  const original = name ?? ''
  for (const pattern of [BRACKET_LABEL, SEPARATOR_LABEL]) {
    const match = pattern.exec(original)
    if (!match) continue
    const label = strictLabel(match[1])
    const rest = match[2].trim()
    if (!label || !rest) continue
    return { ...label, name: rest.charAt(0).toLocaleUpperCase('ru') + rest.slice(1) }
  }
  return { weekday: null, meal: null, name: original.trim() }
}

function dishKey(name: string): string {
  return words(name).join(' ')
}

function emptyMeals(): Record<MealKind, PublicProduct[]> {
  return { breakfast: [], lunch: [], sides: [], snack: [], dinner: [], other: [] }
}

/**
 * Lays the venue's categories out as a week. Works with every shape the menu has been entered in:
 * one category per day + meal ("mon-breakfast", "Понедельник: завтрак"), one category per day with
 * the meal in the dish name ("Понедельник" → "(Завтрак) Омлет"), or a mix. Within a day dishes are
 * ordered breakfast → lunch → sides → snack → dinner → unlabelled, whatever their sort_order.
 */
export function buildWeeklyMenu(categories: PublicCategory[] | null | undefined): WeeklyMenu {
  const days: WeeklyDay[] = WEEKDAYS.map((day) => ({ weekday: day.id, meals: emptyMeals() }))
  const seen = new Set<string>()
  const extras: PublicCategory[] = []

  for (const category of categories ?? []) {
    if (!category) continue
    const categoryLabel = classifyWeeklyCategory(category)
    const everyDay: PublicProduct[] = []

    for (const product of category.menu_products ?? []) {
      if (!product?.name?.trim()) continue
      const dish = splitDishLabel(product.name)
      const shown = dish.name === product.name ? product : { ...product, name: dish.name }
      const weekday = dish.weekday ?? categoryLabel.weekday
      if (!weekday) {
        everyDay.push(shown)
        continue
      }
      const meal = dish.meal ?? categoryLabel.meal ?? 'other'
      const key = `${weekday}|${meal}|${dishKey(dish.name)}`
      if (seen.has(key)) continue
      seen.add(key)
      days[weekday - 1].meals[meal].push(shown)
    }

    if (everyDay.length) extras.push({ ...category, menu_products: everyDay })
  }

  return { days, extras }
}

export function dayHasMeals(day: WeeklyDay): boolean {
  return Object.values(day.meals).some((dishes) => dishes.length > 0)
}

/** Total dishes the guest would see over the whole week, including the every-day list. */
export function countWeeklyDishes(menu: WeeklyMenu): number {
  const daily = menu.days.reduce(
    (sum, day) => sum + Object.values(day.meals).reduce((daySum, dishes) => daySum + dishes.length, 0),
    0,
  )
  return daily + menu.extras.reduce((sum, category) => sum + category.menu_products.length, 0)
}
