import type { PublicCategory, PublicProduct, PublicRestaurantMenu } from '@/lib/restaurant/types'
// Relative import so the unit tests (plain vitest, no path aliases) can load this module.
import { MEAL_LABELS, WEEKDAYS, type MealKind } from './weekly-menu'

/**
 * Built-in copy of a weekly-view venue's menu, shown only when the database returns nothing usable
 * (query error, venue hidden or missing, every dish deleted). The admin panel stays the source of
 * truth: as soon as the database has dishes again, the page shows them instead of this copy.
 *
 * Diamond Infinity: copied from the menu entered in the admin panel on 2026-12-17.
 */

type Dish = { name: string; description?: string; image?: string }
type DayMenu = Partial<Record<MealKind, Dish[]>>
type FallbackVenue = { name: string; days: Record<string, DayMenu> }

const IMG = 'https://i.postimg.cc/'

const FALLBACK_VENUES: Record<string, FallbackVenue> = {
  'diamond-infinity': {
    name: 'Diamond Infinity',
    days: {
      mon: {
        breakfast: [
          { name: 'Омлет', image: `${IMG}wvzjXksq/Quick-And-Easy-Fluffy-Omelette-Quick-Omelette-Omelette-With-Herbs-Fluffy-Eggs-PNG-Transparent-Ima.jpg` },
          { name: 'Баурсаки', image: `${IMG}m29Z5q38/bauyrsak.jpg` },
        ],
        lunch: [{ name: 'Борщ', image: `${IMG}nz5ZdYXC/Bors.jpg` }],
        dinner: [{ name: 'Кавоб', image: `${IMG}FsF5jBWc/Kazan-kabob.jpg` }],
      },
      tue: {
        breakfast: [{ name: 'Овсяная Каша', image: `${IMG}d0P597QJ/656540451898556040.jpg` }],
        lunch: [{ name: 'Мастава', image: `${IMG}XvL9yXp5/image-large-81295ed3db9f19a1d-90942671.jpg` }],
        dinner: [{ name: 'Димлама', image: `${IMG}rwCrvzGh/u-1c40aaf93827ee2042db49684108a8a5.jpg` }],
      },
      wed: {
        breakfast: [{ name: 'Панкейки со сметаной', image: `${IMG}hhRXYqXV/852587773223860344.jpg` }],
        lunch: [{ name: 'Суп из костей', image: `${IMG}HLYSrrpj/Mutton-Bone-soup-is-a-healthy-meal-This-soup-is.jpg` }],
        dinner: [{ name: 'Самбуса', image: `${IMG}HkHzNr8j/Don-t-miss-this-recipe.jpg` }],
      },
      thu: {
        breakfast: [{ name: 'Каша манная', image: `${IMG}g2NVBNWp/How-To-Make-Cream-of-Wheat-Hot-Cereal-Olga-s-Flavor-Factory.jpg` }],
        lunch: [{ name: 'Ош', image: `${IMG}3NXpjZBX/Os-plov.jpg` }],
        dinner: [{ name: 'Щи', image: `${IMG}QdyBTPDM/Si-iz-svezej-kapusty-klassiceskij-recept.jpg` }],
      },
      fri: {
        breakfast: [{ name: 'Шакшука', image: `${IMG}nLmLQhTg/Saksuka.jpg` }],
        lunch: [{ name: 'Ошу-орд', image: `${IMG}6qgSRtM0/images.jpg` }],
        dinner: [{ name: 'Голубцы', image: `${IMG}fW1DYNtG/Farsirovannyj-perec.jpg` }],
      },
      sat: {
        breakfast: [{ name: 'Рисовая каша', image: `${IMG}bJWc0xJx/Risovaa-kasa-na-moloke.jpg` }],
        lunch: [
          { name: 'Котлеты', image: `${IMG}2Srpx8zs/Kotlety-Borodinskie-(s-Borodinskim-hlebom)-recept-s-foto.jpg` },
          { name: 'Гуляш', image: `${IMG}8PTwKF6M/BEEF-CALDERETA.jpg` },
        ],
        sides: [{ name: 'Гречка, Макароны, Пюре и Рис', image: `${IMG}9FfZwy9y/DSC-6061.jpg` }],
        dinner: [{ name: 'Тефтели', image: `${IMG}BQdbZFBC/big-326175.png` }],
      },
      sun: {
        breakfast: [
          {
            name: 'Блинчики с мясом либо творогом',
            description: 'На выбор "Блинчики с Мясом" либо "Блинчики с Творогом"',
            image: `${IMG}VLjv66GC/Blog-Cakes-Food-Photo-on-Instagram-BLINY-S.jpg`,
          },
        ],
        lunch: [{ name: 'Куриный суп', image: `${IMG}XJRNNS9m/Kurinyj-sup-recept-kotoryj-polucaetsa-prozracnym-aromatnym-i-neveroatno-vkusnym.jpg` }],
        dinner: [{ name: 'Чебуреки', image: `${IMG}fRzzRv0N/Crispy-Homemade-Chebureki-Golden-Fried-Pastries.jpg` }],
      },
    },
  },
}

const MEAL_ORDER: MealKind[] = ['breakfast', 'lunch', 'sides', 'snack', 'dinner', 'other']

function fallbackCategories(slug: string, venue: FallbackVenue): PublicCategory[] {
  const categories: PublicCategory[] = []
  for (const day of WEEKDAYS) {
    const dayMenu = venue.days[day.key] ?? {}
    for (const meal of MEAL_ORDER) {
      const dishes = dayMenu[meal]
      if (!dishes?.length) continue
      const categoryId = `fallback-${slug}-${day.key}-${meal}`
      categories.push({
        id: categoryId,
        name: `${day.name}: ${MEAL_LABELS[meal]}`,
        slug: `${day.key}-${meal}`,
        description: null,
        sort_order: categories.length,
        menu_products: dishes.map((dish, index): PublicProduct => ({
          id: `${categoryId}-${index}`,
          category_id: categoryId,
          name: dish.name,
          slug: `${day.key}-${meal}-${index}`,
          description: dish.description ?? null,
          ingredients: null,
          allergens: [],
          portion: null,
          image_url: dish.image ?? null,
          price_uzs: 0,
          preparation_minutes: null,
          is_popular: false,
          is_new: false,
          available: true,
          product_modifier_groups: [],
        })),
      })
    }
  }
  return categories
}

export function getWeeklyFallbackMenu(slug: string, tableNumber: string): PublicRestaurantMenu | null {
  const venue = FALLBACK_VENUES[slug]
  if (!venue) return null
  return {
    restaurant: {
      id: `fallback-${slug}`,
      name: venue.name,
      slug,
      description: null,
      logo_url: null,
      cover_url: null,
      address: null,
      phone: null,
      currency: 'UZS',
    },
    table: { id: `fallback-${slug}-table`, table_number: tableNumber },
    categories: fallbackCategories(slug, venue),
  }
}
