'use client'

import Image from 'next/image'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import type { PublicProduct, PublicRestaurantMenu } from '@/lib/restaurant/types'
import {
  buildWeeklyMenu,
  dayHasMeals,
  getWeekdayInTimeZone,
  MEAL_LABELS,
  WEEKDAYS,
  type MealKind,
  type Weekday,
} from '@/lib/restaurant/weekly-menu'
import styles from './weekly-menu.module.css'

type VenueBrand = {
  emblem: { src: string; width: number; height: number }
  tagline: string
}

const VENUE_BRANDS: Record<string, VenueBrand> = {
  'diamond-infinity': {
    emblem: { src: '/venues/diamond-infinity-emblem.webp', width: 720, height: 491 },
    tagline: 'Medical Clinic',
  },
}

// Sides are listed under lunch, the way the clinic's menu reads.
const DAY_MEALS: MealKind[] = ['breakfast', 'lunch', 'snack', 'dinner', 'other']

function Dishes({
  dishes,
  failedImages,
  onImageError,
}: {
  dishes: PublicProduct[]
  failedImages: Record<string, boolean>
  onImageError: (id: string) => void
}) {
  return (
    <ul className={styles.dishes}>
      {dishes.map((dish) => {
        const image = dish.image_url && !failedImages[dish.id] ? dish.image_url : null
        return (
          <li key={dish.id} className={styles.dish}>
            {image && (
              <Image
                className={styles.dishImage}
                src={image}
                alt=""
                width={640}
                height={400}
                sizes="(max-width: 640px) 90vw, 560px"
                loading="lazy"
                unoptimized
                onError={() => onImageError(dish.id)}
              />
            )}
            <span className={styles.dishName}>{dish.name}</span>
            {dish.description && <small>{dish.description}</small>}
          </li>
        )
      })}
    </ul>
  )
}

export default function WeeklyMenu({
  menu,
  initialWeekday,
}: {
  menu: PublicRestaurantMenu
  initialWeekday: Weekday
}) {
  const weekly = useMemo(() => buildWeeklyMenu(menu.categories), [menu.categories])
  const brand = VENUE_BRANDS[menu.restaurant.slug]
  const [nameFirst, ...nameRest] = (menu.restaurant.name ?? '').trim().split(/\s+/)

  const [today, setToday] = useState<Weekday>(initialWeekday)
  const [selected, setSelected] = useState<Weekday>(initialWeekday)
  const todayRef = useRef<Weekday>(initialWeekday)
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({})
  const markImageFailed = (id: string) => setFailedImages((current) => ({ ...current, [id]: true }))

  // A page left open overnight should move on to the new day when the guest returns to it.
  useEffect(() => {
    const syncToday = () => {
      if (document.visibilityState !== 'visible') return
      const now = getWeekdayInTimeZone(new Date())
      if (now === todayRef.current) return
      todayRef.current = now
      setToday(now)
      setSelected(now)
    }
    document.addEventListener('visibilitychange', syncToday)
    return () => document.removeEventListener('visibilitychange', syncToday)
  }, [])

  function selectDay(weekday: Weekday, focus = false) {
    setSelected(weekday)
    if (focus) tabRefs.current[weekday - 1]?.focus()
  }

  function onTabKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const moves: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 }
    let next: number | null = null
    if (event.key in moves) next = ((selected - 1 + moves[event.key] + 7) % 7) + 1
    if (event.key === 'Home') next = 1
    if (event.key === 'End') next = 7
    if (next === null) return
    event.preventDefault()
    selectDay(next as Weekday, true)
  }

  const day = weekly.days[selected - 1]
  const dayInfo = WEEKDAYS[selected - 1]
  const todayInfo = WEEKDAYS[today - 1]
  const hasMeals = dayHasMeals(day)

  return (
    <main className={styles.page} lang="ru">
      <header className={styles.hero}>
        {brand ? (
          <Image
            className={styles.emblem}
            src={brand.emblem.src}
            alt=""
            width={brand.emblem.width}
            height={brand.emblem.height}
            loading="eager"
            fetchPriority="high"
            unoptimized
          />
        ) : menu.restaurant.logo_url ? (
          <Image className={styles.logo} src={menu.restaurant.logo_url} alt="" width={96} height={96} unoptimized />
        ) : null}

        <h1 className={styles.wordmark}>
          <span className={styles.wordPrimary}>{nameFirst}</span>
          {nameRest.length > 0 && <span className={styles.wordSecondary}>{nameRest.join(' ')}</span>}
        </h1>
        {brand && <p className={styles.tagline}>{brand.tagline}</p>}

        <svg className={styles.pulse} viewBox="0 0 240 24" aria-hidden="true" focusable="false">
          <path d="M0 13 H100 l5 -2 l5 6 l6 -15 l6 20 l5 -12 l4 3 H240" />
        </svg>

        <p className={styles.heroTitle}>{menu.restaurant.description || 'Меню на неделю'}</p>
      </header>

      <div className={styles.days}>
        <div className={styles.daysInner} role="tablist" aria-label="Дни недели">
          {WEEKDAYS.map((entry, index) => {
            const isSelected = entry.id === selected
            const isToday = entry.id === today
            return (
              <button
                key={entry.id}
                ref={(node) => {
                  tabRefs.current[index] = node
                }}
                type="button"
                role="tab"
                id={`day-tab-${entry.id}`}
                aria-selected={isSelected}
                aria-controls="day-panel"
                aria-label={isToday ? `${entry.name}, сегодня` : entry.name}
                tabIndex={isSelected ? 0 : -1}
                className={styles.dayTab}
                data-selected={isSelected || undefined}
                data-today={isToday || undefined}
                onClick={() => selectDay(entry.id)}
                onKeyDown={onTabKeyDown}
              >
                <span>{entry.short}</span>
                <i className={styles.todayDot} aria-hidden="true" />
              </button>
            )
          })}
        </div>
      </div>

      <section
        className={styles.panel}
        id="day-panel"
        role="tabpanel"
        aria-labelledby={`day-tab-${selected}`}
        tabIndex={-1}
      >
        <div className={styles.panelInner} key={selected}>
          <div className={styles.dayHead}>
            <h2>{dayInfo.name}</h2>
            {selected === today ? (
              <p className={styles.todayNote}>Сегодня</p>
            ) : (
              <button type="button" className={styles.backToday} onClick={() => selectDay(today, true)}>
                Показать меню на сегодня ({todayInfo.name.toLowerCase()})
              </button>
            )}
          </div>

          {hasMeals ? (
            <ol className={styles.meals}>
              {DAY_MEALS.map((meal) => {
                const dishes = day.meals[meal]
                const sides = meal === 'lunch' ? day.meals.sides : []
                if (!dishes.length && !sides.length) return null
                return (
                  <li key={meal} className={styles.meal}>
                    <h3>{MEAL_LABELS[meal]}</h3>
                    {dishes.length > 0 && (
                      <Dishes dishes={dishes} failedImages={failedImages} onImageError={markImageFailed} />
                    )}
                    {sides.length > 0 && (
                      <div className={styles.sides}>
                        <h4>{MEAL_LABELS.sides}</h4>
                        {sides.some((side) => side.image_url && !failedImages[side.id]) ? (
                          <Dishes dishes={sides} failedImages={failedImages} onImageError={markImageFailed} />
                        ) : (
                          <ul className={styles.chips}>
                            {sides.map((side) => (
                              <li key={side.id}>{side.name}</li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </li>
                )
              })}
            </ol>
          ) : weekly.extras.length === 0 ? (
            <p className={styles.empty}>На этот день меню пока не добавлено.</p>
          ) : null}

          {weekly.extras.length > 0 && (
            <div className={styles.extras}>
              <h3>Каждый день</h3>
              {weekly.extras.map((category) => (
                <div key={category.id}>
                  <h4>{category.name}</h4>
                  <ul className={styles.chips}>
                    {category.menu_products.map((product) => (
                      <li key={product.id}>{product.name}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <footer className={styles.footer}>
        <span>{menu.restaurant.name}{brand ? ` ${brand.tagline}` : ''}</span>
        <small>Электронное меню BirTapCard</small>
      </footer>
    </main>
  )
}
