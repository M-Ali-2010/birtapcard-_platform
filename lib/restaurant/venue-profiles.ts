import type { MenuLanguage } from './menu-language'

/**
 * Per-venue presentation of the guest menu and order page: theme classes, menu languages and the
 * translated tagline. Venues not listed here get the default BirTapCard look in Russian only.
 */
export type VenueProfile = {
  /** Extra classes on the guest menu <main>. */
  pageClass: string | null
  /** Extra classes on the guest menu header. */
  headClass: string | null
  /** Extra classes on the order-status page, so the guest stays in the venue's look after ordering. */
  orderPageClass: string | null
  /** Languages offered in the switch, in display order. One entry hides the switch. */
  languages: readonly MenuLanguage[]
  defaultLanguage: MenuLanguage
  /** Tagline for languages other than Russian (Russian comes from the database description). */
  description: Partial<Record<MenuLanguage, string>>
  /** Shows the demo "call waiter" button. */
  waiterDemo: boolean
  /** Phone status-bar colour on the guest menu (matches the hero); null keeps the app default. */
  themeColor: string | null
}

const DEFAULT_PROFILE: VenueProfile = {
  pageClass: null,
  headClass: null,
  orderPageClass: null,
  languages: ['ru'],
  defaultLanguage: 'ru',
  description: {},
  waiterDemo: false,
  themeColor: null,
}

const VENUE_PROFILES: Record<string, VenueProfile> = {
  'plov-city': {
    pageClass: 'rm-page--national rm-page--lacquer',
    headClass: 'rm-head--waiter-demo',
    orderPageClass: null,
    languages: ['uz', 'ru', 'en'],
    defaultLanguage: 'uz',
    description: { uz: 'Toshkentdagi haqiqiy palov.', en: 'Authentic Tashkent plov.' },
    waiterDemo: true,
    themeColor: null,
  },
  'mant-uygur': {
    pageClass: 'rm-page--mant',
    headClass: null,
    orderPageClass: 'ot-page--mant',
    languages: ['ru', 'uz', 'en'],
    defaultLanguage: 'ru',
    description: { uz: 'Uyg‘ur mantilari', en: 'Uyghur manti' },
    waiterDemo: false,
    themeColor: '#D9220F',
  },
}

export function getVenueProfile(slug: string | null | undefined): VenueProfile {
  return (slug && VENUE_PROFILES[slug]) || DEFAULT_PROFILE
}

/** The language to show: a saved choice if this venue offers it, otherwise the venue default. */
export function resolveVenueLanguage(profile: VenueProfile, saved: string | null | undefined): MenuLanguage {
  return profile.languages.find((language) => language === saved) ?? profile.defaultLanguage
}
