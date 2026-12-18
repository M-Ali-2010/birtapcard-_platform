import { notFound } from 'next/navigation'
import type { Metadata, Viewport } from 'next'
import { getPublicRestaurantMenu } from '@/lib/restaurant/public-menu'
import { getVenueMenuMode } from '@/lib/restaurant/venue-modes'
import { getVenueProfile } from '@/lib/restaurant/venue-profiles'
import { getWeekdayInTimeZone } from '@/lib/restaurant/weekly-menu'
import { getWeeklyVenueMenu } from '@/lib/restaurant/weekly-venue'
import RestaurantMenu from '@/components/restaurant/public-menu'
import WeeklyMenu from '@/components/restaurant/weekly-menu'

// Weekly-view venues (view-only meal plans) load through getWeeklyVenueMenu, which never comes back
// empty for a venue that has a built-in copy. Ordering venues keep the plain loader.
function isWeeklyView(slug: string) {
  return getVenueMenuMode(slug) === 'weekly-view'
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; number: string }>
}): Promise<Metadata> {
  const { slug, number } = await params
  if (isWeeklyView(slug)) {
    const menu = await getWeeklyVenueMenu(slug, number)
    if (!menu) return { title: 'Меню не найдено · BirTapCard' }
    return {
      title: `${menu.restaurant.name} — меню на неделю`,
      description: `Меню питания ${menu.restaurant.name} на каждый день недели: завтрак, обед и ужин`,
    }
  }
  const menu = await getPublicRestaurantMenu(slug, number)
  if (!menu) return { title: 'Меню не найдено · BirTapCard' }
  return {
    title: `${menu.restaurant.name} · Стол ${menu.table.table_number} — Меню`,
    description: `Электронное меню и заказ со стола в ресторане ${menu.restaurant.name}`,
  }
}

export async function generateViewport({
  params,
}: {
  params: Promise<{ slug: string; number: string }>
}): Promise<Viewport> {
  const { slug } = await params
  // Match the phone's status bar to the navy header of the weekly menu.
  if (isWeeklyView(slug)) return { themeColor: '#102B49' }
  const { themeColor } = getVenueProfile(slug)
  return themeColor ? { themeColor } : {}
}

export default async function RestaurantTablePage({
  params,
}: {
  params: Promise<{ slug: string; number: string }>
}) {
  const { slug, number } = await params
  if (isWeeklyView(slug)) {
    const menu = await getWeeklyVenueMenu(slug, number)
    if (!menu) notFound()
    return <WeeklyMenu menu={menu} initialWeekday={getWeekdayInTimeZone(new Date())} />
  }
  const menu = await getPublicRestaurantMenu(slug, number)
  if (!menu) notFound()
  return <RestaurantMenu menu={menu} />
}
