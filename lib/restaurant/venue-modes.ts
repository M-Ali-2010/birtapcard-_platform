/**
 * How a venue's guest page behaves.
 * - `order`: the standard menu with cart and table ordering.
 * - `weekly-view`: a read-only weekly meal plan (no prices, no cart, orders rejected by the API).
 */
export type VenueMenuMode = 'order' | 'weekly-view'

const VENUE_MENU_MODES: Record<string, VenueMenuMode> = {
  'diamond-infinity': 'weekly-view',
}

export function getVenueMenuMode(slug: string): VenueMenuMode {
  return VENUE_MENU_MODES[slug] ?? 'order'
}

export function venueAcceptsOrders(slug: string): boolean {
  return getVenueMenuMode(slug) === 'order'
}
