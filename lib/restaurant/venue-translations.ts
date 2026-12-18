/**
 * uz/en copies of a venue's menu, keyed by category and product slug. Russian is the database copy,
 * so only the other languages live here. Slugs must be unique across venues: prefix them with the
 * venue slug ("mant-uygur-…", "plov-city-item-…").
 */
export type VenueTranslations = {
  categories: Record<string, { uz?: string; en?: string }>
  products: Record<string, { uz?: string; en?: string; descriptionUz?: string; descriptionEn?: string }>
}
