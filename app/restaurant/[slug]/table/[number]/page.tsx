import { notFound } from 'next/navigation'
import type { Metadata, Viewport } from 'next'
import { getPublicRestaurantMenu } from '@/lib/restaurant/public-menu'
import { getVenueMenuMode } from '@/lib/restaurant/venue-modes'
import { getWeekdayInTimeZone } from '@/lib/restaurant/weekly-menu'
import RestaurantMenu from '@/components/restaurant/public-menu'
import WeeklyMenu from '@/components/restaurant/weekly-menu'

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; number: string }>
}): Promise<Metadata> {
  const { slug, number } = await params
  const menu = await getPublicRestaurantMenu(slug, number)
  if (!menu) return { title: 'Меню не найдено · BirTapCard' }
  if (getVenueMenuMode(menu.restaurant.slug) === 'weekly-view') {
    return {
      title: `${menu.restaurant.name} — меню на неделю`,
      description: `Меню питания ${menu.restaurant.name} на каждый день недели: завтрак, обед и ужин`,
    }
  }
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
  if (getVenueMenuMode(slug) === 'weekly-view') return { themeColor: '#102B49' }
  return {}
}

export default async function RestaurantTablePage({
  params,
}: {
  params: Promise<{ slug: string; number: string }>
}) {
  const { slug, number } = await params
  const menu = await getPublicRestaurantMenu(slug, number)
  if (!menu) notFound()
  if (getVenueMenuMode(menu.restaurant.slug) === 'weekly-view') {
    return <WeeklyMenu menu={menu} initialWeekday={getWeekdayInTimeZone(new Date())} />
  }
  return <RestaurantMenu menu={menu} />
}
