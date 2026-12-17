import 'server-only'

import { cache } from 'react'
import { getPublicRestaurantMenu } from '@/lib/restaurant/public-menu'
import type { PublicRestaurantMenu } from '@/lib/restaurant/types'
import { getWeeklyFallbackMenu } from '@/lib/restaurant/weekly-fallback'
import { buildWeeklyMenu, countWeeklyDishes } from '@/lib/restaurant/weekly-menu'

/**
 * Menu for a weekly-view venue (view-only meal plan). The admin-panel data wins whenever it has at
 * least one dish; otherwise — database error, venue hidden or missing, unknown table number, all
 * dishes removed — the built-in copy is shown, so a printed QR code never leads to an empty page.
 * Wrapped in React `cache` so generateMetadata and the page share one database round trip.
 */
export const getWeeklyVenueMenu = cache(
  async (slug: string, tableNumber: string): Promise<PublicRestaurantMenu | null> => {
    let menu: PublicRestaurantMenu | null = null
    let readFailed = false
    try {
      menu = await getPublicRestaurantMenu(slug, tableNumber)
    } catch (error) {
      readFailed = true
      console.error(`[weekly-menu] ${slug}: database read failed`, error)
    }

    if (menu && countWeeklyDishes(buildWeeklyMenu(menu.categories)) > 0) return menu

    const fallback = getWeeklyFallbackMenu(slug, tableNumber)
    if (!fallback) return menu
    const reason = readFailed ? 'database read failed' : menu ? 'no dishes in the database' : 'venue or table not found, or hidden'
    console.warn(`[weekly-menu] ${slug}/table/${tableNumber}: ${reason}; showing the built-in menu`)
    return { ...fallback, restaurant: menu ? { ...fallback.restaurant, ...menu.restaurant } : fallback.restaurant }
  },
)
