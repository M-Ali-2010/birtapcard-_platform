/**
 * Building blocks of a clinic's public price list: types, search, the patient's list and its total.
 * Pure functions only (no React, no network), so the page never depends on the database.
 */

export const CLINIC_LANGUAGES = ['ru', 'uz', 'en'] as const
export type ClinicLanguage = (typeof CLINIC_LANGUAGES)[number]
export type Localized = Record<ClinicLanguage, string>

export function isClinicLanguage(value: unknown): value is ClinicLanguage {
  return CLINIC_LANGUAGES.some((language) => language === value)
}

/** Word forms for counting: Russian needs three, English two, Uzbek one ("3 ta gormon"). */
export type CountForms = { ru: [one: string, few: string, many: string]; uz: string; en: [one: string, other: string] }

/** Services a patient may need several of: three blood-chemistry indicators, two sessions, … */
export type ServiceUnit = 'indicator' | 'hormone' | 'infection' | 'session' | 'procedure'

export type ClinicService = {
  id: string
  name: Localized
  /** Name that stands on its own in the patient's list ("УЗИ почек" for the "Почки" row). */
  fullName?: Localized
  /** What it is, in a few plain words. */
  hint?: Localized
  /** Price in Uzbek sum: for one `unit` when there is one, otherwise for the service. */
  price: number
  unit?: ServiceUnit
  /** Extra words people search by: everyday names, abbreviations, Uzbek Cyrillic. Never shown. */
  keywords?: string
}

export type ServiceGroup = { id: string; title?: Localized; services: readonly ClinicService[] }

export type ServiceSection = {
  id: string
  title: Localized
  /** What the prices in the section cover. */
  note: Localized
  groups: readonly ServiceGroup[]
}

export const SERVICE_UNITS: Record<ServiceUnit, { per: Localized | null; count: CountForms }> = {
  indicator: {
    per: { ru: 'за один показатель', uz: 'bitta ko‘rsatkich uchun', en: 'per indicator' },
    count: { ru: ['показатель', 'показателя', 'показателей'], uz: 'ko‘rsatkich', en: ['indicator', 'indicators'] },
  },
  hormone: {
    per: { ru: 'за один гормон', uz: 'bitta gormon uchun', en: 'per hormone' },
    count: { ru: ['гормон', 'гормона', 'гормонов'], uz: 'gormon', en: ['hormone', 'hormones'] },
  },
  infection: {
    per: { ru: 'за одну инфекцию', uz: 'bitta infeksiya uchun', en: 'per infection' },
    count: { ru: ['инфекция', 'инфекции', 'инфекций'], uz: 'infeksiya', en: ['infection', 'infections'] },
  },
  session: {
    per: { ru: 'за 15 минут', uz: '15 daqiqa uchun', en: 'per 15 minutes' },
    count: { ru: ['сеанс', 'сеанса', 'сеансов'], uz: 'seans', en: ['session', 'sessions'] },
  },
  // The section note already says the price is for one procedure, so nothing is repeated in the row.
  procedure: {
    per: null,
    count: { ru: ['процедура', 'процедуры', 'процедур'], uz: 'muolaja', en: ['procedure', 'procedures'] },
  },
}

/* ---------- Numbers and words ---------- */

const NBSP = '\u00a0'
export const CURRENCY: Localized = { ru: 'сум', uz: 'so‘m', en: 'UZS' }

/** "150 000" (ru, uz) or "150,000" (en). Written by hand so server and browser always agree. */
export function formatAmount(amount: number, language: ClinicLanguage): string {
  return String(amount).replace(/\B(?=(\d{3})+(?!\d))/g, language === 'en' ? ',' : NBSP)
}

export function formatSum(amount: number, language: ClinicLanguage): string {
  return `${formatAmount(amount, language)}${NBSP}${CURRENCY[language]}`
}

/** "1 услуга", "3 услуги", "5 услуг"; "3 ta xizmat"; "1 service", "3 services". */
export function countLabel(count: number, forms: CountForms, language: ClinicLanguage): string {
  if (language === 'uz') return `${count} ta ${forms.uz}`
  if (language === 'en') return `${count} ${forms.en[count === 1 ? 0 : 1]}`
  const lastTwo = count % 100
  const last = count % 10
  const form = lastTwo >= 11 && lastTwo <= 14 ? 2 : last === 1 ? 0 : last >= 2 && last <= 4 ? 1 : 2
  return `${count} ${forms.ru[form]}`
}

export function allServices(sections: readonly ServiceSection[]): ClinicService[] {
  return sections.flatMap((section) => section.groups.flatMap((group) => group.services))
}

/* ---------- Search ---------- */

const UZBEK_CYRILLIC: Record<string, string> = { қ: 'к', ғ: 'г', ҳ: 'х' }

/** Lower case, no accents or apostrophes, Uzbek Cyrillic letters folded: "Бўйрак" → "буирак". */
export function normalizeSearch(text: string): string {
  return text
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[ʻʼ‘’'`´]/g, '')
    .replace(/[қғҳ]/g, (letter) => UZBEK_CYRILLIC[letter])
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

function commonPrefix(a: string, b: string): number {
  let length = 0
  while (length < a.length && length < b.length && a[length] === b[length]) length += 1
  return length
}

/** Number of typed-letter mistakes between two words, giving up once it exceeds `limit`. */
function withinTypos(a: string, b: string, limit: number): boolean {
  if (Math.abs(a.length - b.length) > limit) return false
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i += 1) {
    const row = [i]
    for (let j = 1; j <= b.length; j += 1) {
      row[j] = Math.min(previous[j] + 1, row[j - 1] + 1, previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    if (Math.min(...row) > limit) return false
    previous = row
  }
  return previous[b.length] <= limit
}

/** Another ending ("щитовидной" for "щитовидная") or a small typo ("кагулограмма"). */
function isCloseWord(typed: string, word: string): boolean {
  if (typed.length < 4) return false
  if (commonPrefix(typed, word) >= Math.max(4, Math.min(typed.length, word.length) - 2)) return true
  if (typed.length < 6) return false
  return withinTypos(typed, word, typed.length >= 9 ? 2 : 1)
}

/** From strict to forgiving; the first stage that finds something wins. */
const SEARCH_STAGES: ((typed: string, word: string) => boolean)[] = [
  // A single letter is a word of its own first: "гепатит с", "вит д".
  (typed, word) => (typed.length === 1 ? word === typed : word.startsWith(typed)),
  (typed, word) => word.startsWith(typed),
  (typed, word) => word.startsWith(typed) || isCloseWord(typed, word),
]

/**
 * Builds a search over the price list. It looks through every language at once, whatever language
 * the page is in, and through section and group titles, so "врач" or "инфекции" finds them all.
 * Returns null for an empty query (show everything).
 */
export function createServiceSearch(sections: readonly ServiceSection[]) {
  const index = sections.flatMap((section) =>
    section.groups.flatMap((group) =>
      group.services.map((service) => {
        const texts = [section.title, group.title, service.name, service.fullName, service.hint]
          .flatMap((text) => (text ? Object.values(text) : []))
        const words = normalizeSearch([...texts, service.keywords ?? ''].join(' ')).split(' ')
        return { id: service.id, words: [...new Set(words)] }
      }),
    ),
  )

  return function findServices(query: string): ReadonlySet<string> | null {
    const typed = normalizeSearch(query).split(' ').filter(Boolean)
    if (!typed.length) return null
    for (const matches of SEARCH_STAGES) {
      const found = index.filter((entry) => typed.every((part) => entry.words.some((word) => matches(part, word))))
      if (found.length) return new Set(found.map((entry) => entry.id))
    }
    return new Set()
  }
}

/** The price list narrowed to the given services; empty groups and sections disappear. */
export function filterSections(
  sections: readonly ServiceSection[],
  ids: ReadonlySet<string> | null,
): readonly ServiceSection[] {
  if (!ids) return sections
  return sections
    .map((section) => ({
      ...section,
      groups: section.groups
        .map((group) => ({ ...group, services: group.services.filter((service) => ids.has(service.id)) }))
        .filter((group) => group.services.length > 0),
    }))
    .filter((section) => section.groups.length > 0)
}

/* ---------- The patient's list ---------- */

/** Service id → how many. */
export type Selection = Readonly<Record<string, number>>
export type SelectionLine = { service: ClinicService; quantity: number; amount: number }

export const MAX_QUANTITY = 20

export function withQuantity(selection: Selection, id: string, quantity: number): Selection {
  const next: Record<string, number> = { ...selection }
  if (quantity < 1) delete next[id]
  else next[id] = Math.min(quantity, MAX_QUANTITY)
  return next
}

/** Lines in price-list order, so the list reads the same however it was put together. */
export function selectionLines(sections: readonly ServiceSection[], selection: Selection): SelectionLine[] {
  return allServices(sections)
    .filter((service) => selection[service.id])
    .map((service) => {
      const quantity = service.unit ? selection[service.id] : 1
      return { service, quantity, amount: service.price * quantity }
    })
}

export function selectionTotal(lines: readonly SelectionLine[]): number {
  return lines.reduce((sum, line) => sum + line.amount, 0)
}

/** Reads a stored list back, dropping anything that is no longer in the price list. */
export function parseSelection(sections: readonly ServiceSection[], stored: string | null): Selection {
  if (!stored) return {}
  try {
    const parsed: unknown = JSON.parse(stored)
    if (!parsed || typeof parsed !== 'object') return {}
    const known = new Set(allServices(sections).map((service) => service.id))
    return Object.fromEntries(
      Object.entries(parsed).filter(
        ([id, quantity]) => known.has(id) && Number.isInteger(quantity) && quantity >= 1 && quantity <= MAX_QUANTITY,
      ),
    )
  } catch {
    return {}
  }
}

export function lineName(line: SelectionLine, language: ClinicLanguage): string {
  return (line.service.fullName ?? line.service.name)[language]
}
