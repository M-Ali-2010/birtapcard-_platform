import type { PublicCategory, PublicProduct } from '../../../lib/restaurant/types'

/**
 * Diamond Infinity exactly as it was entered in the production admin panel (read from the live
 * page on 2026-12-17): one category per day with auto-generated "item-…" slugs, the meal written as
 * a "(Завтрак)" prefix in the dish name, sort_order 0 everywhere, Wednesday's dinner stored before
 * its lunch, one leftover empty "Понедельник Завтрак" category, and all four garnishes as one dish.
 */

function dish(id: string, name: string, description: string | null = null): PublicProduct {
  return {
    id,
    category_id: '',
    name,
    slug: `item-${id}`,
    description,
    ingredients: null,
    allergens: [],
    portion: null,
    image_url: `https://i.postimg.cc/${id}/photo.jpg`,
    price_uzs: 0,
    preparation_minutes: null,
    is_popular: false,
    is_new: false,
    available: true,
    product_modifier_groups: [],
  }
}

function day(id: string, name: string, dishes: PublicProduct[]): PublicCategory {
  return {
    id,
    name,
    slug: `item-${id}`,
    description: null,
    sort_order: 0,
    menu_products: dishes.map((entry) => ({ ...entry, category_id: id })),
  }
}

export const DIAMOND_INFINITY_ADMIN_CATEGORIES: PublicCategory[] = [
  day('108b52f4', 'Понедельник Завтрак', []),
  day('9aa25639', 'Понедельник', [
    dish('95617ae7', '(Завтрак) Омлет'),
    dish('2a75778e', '(Завтрак) Баурсаки'),
    dish('66aad127', '(Обед) Борщ'),
    dish('e47a9107', '(Ужин) Кавоб'),
  ]),
  day('d632f024', 'Вторник', [
    dish('19a4d588', '(Завтрак) Овсяная Каша'),
    dish('12912521', '(Обед) Мастава'),
    dish('6c7b859e', '(Ужин) Димлама'),
  ]),
  day('a0b75ec3', 'Среда', [
    dish('e9bbc680', '(Завтрак) Панкейки со сметаной'),
    dish('0ffef2d6', '(Ужин) Самбуса'),
    dish('7d9fe031', '(Обед) Суп из костей'),
  ]),
  day('a47a3579', 'Четверг', [
    dish('de62fd48', '(Завтрак) Каша манная'),
    dish('df54bd79', '(Обед) Ош'),
    dish('a38bfecd', '(Ужин) Щи'),
  ]),
  day('915bdf5a', 'Пятница', [
    dish('39e3eb7f', '(Завтрак) Шакшука'),
    dish('0ca56aa6', '(Обед) Ошу-орд'),
    dish('a38d1ec7', '(Ужин) Голубцы'),
  ]),
  day('70258d73', 'Суббота', [
    dish('2bc0d6bd', '(Завтрак) Рисовая каша'),
    dish('2405755f', '(Обед) Котлеты'),
    dish('00787b71', '(Обед) Гуляш'),
    dish('7b0ce466', '(Гарниры) Гречка, Макароны, Пюре и Рис'),
    dish('d9bbf65c', '(Ужин) Тефтели'),
  ]),
  day('3974da32', 'Воскресенье', [
    dish('8b263afd', '(Завтрак) Блинчики с мясом либо творогом', 'На выбор "Блинчики с Мясом" либо "Блинчики с Творогом"'),
    dish('56ab3897', '(Обед) Куриный суп'),
    dish('52beb2e0', '(Ужин) Чебуреки'),
  ]),
]
