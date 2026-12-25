'use client'

import Image from 'next/image'
import { useEffect, useRef, useState } from 'react'
import { Icon } from '@/components/ui/icons'
import { CLINIC_COPY, LANGUAGE_NAMES, SERVICE_COUNT } from '@/lib/clinic/copy'
import { DIAMOND_INFINITY_PHONE as PHONE, DIAMOND_INFINITY_SECTIONS as SECTIONS } from '@/lib/clinic/diamond-infinity'
import {
  CLINIC_LANGUAGES,
  countLabel,
  createServiceSearch,
  filterSections,
  formatSum,
  isClinicLanguage,
  lineName,
  MAX_QUANTITY,
  parseSelection,
  selectionLines,
  selectionTotal,
  SERVICE_UNITS,
  withQuantity,
  type ClinicLanguage,
  type ClinicService,
  type Selection,
  type SelectionLine,
} from '@/lib/clinic/services'
import styles from './clinic-services.module.css'

const LANGUAGE_KEY = 'birtapcard:clinic-language:diamond-infinity'
// Kept for this tab only: the list can say a lot about a person's health, and the page may be
// opened on a shared tablet at the reception.
const LIST_KEY = 'birtapcard:clinic-list:diamond-infinity'

const findServices = createServiceSearch(SECTIONS)

// Storage can be blocked (private mode, in-app browsers); the page works without it.
function readStored(kind: 'localStorage' | 'sessionStorage', key: string): string | null {
  try {
    return window[kind].getItem(key)
  } catch {
    return null
  }
}

function writeStored(kind: 'localStorage' | 'sessionStorage', key: string, value: string) {
  try {
    window[kind].setItem(key, value)
  } catch {
    // Nothing to do: the choice still applies to this visit.
  }
}

/** The tick box: an outlined lozenge that turns into a small cut sapphire when ticked. */
function Gem() {
  return (
    <svg className={styles.gem} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path className={styles.gemOutline} d="M16 5 27 16 16 27 5 16Z" />
      <path className={styles.gemPlus} d="M16 11.75v8.5M11.75 16h8.5" />
      <g className={styles.gemStone}>
        <path className={styles.gemBase} d="M16 5 27 16 16 27 5 16Z" />
        <path className={styles.gemLight} d="M16 5 5 16h11Z" />
        <path className={styles.gemDark} d="M16 27 27 16H16Z" />
        <path className={styles.gemCheck} d="m11.4 16.3 3.3 3.3 6.1-6.7" />
      </g>
    </svg>
  )
}

/** Opens the dialler. The number is always in the accessible name, even where only a word shows. */
function CallLink({
  language,
  className,
  children,
}: {
  language: ClinicLanguage
  className: string
  children: React.ReactNode
}) {
  return (
    <a className={className} href={`tel:${PHONE.dial}`} aria-label={`${CLINIC_COPY[language].callClinic}: ${PHONE.shown}`}>
      <Icon name="phone" size={18} />
      {children}
    </a>
  )
}

function Quantity({
  service,
  name,
  quantity,
  language,
  onChange,
}: {
  service: ClinicService
  name: string
  quantity: number
  language: ClinicLanguage
  onChange: (id: string, quantity: number) => void
}) {
  if (!service.unit) return null
  const copy = CLINIC_COPY[language]
  return (
    <div className={styles.quantity}>
      <button type="button" onClick={() => onChange(service.id, quantity - 1)} aria-label={copy.fewer(name)}>
        <Icon name="minus" size={18} />
      </button>
      <span>{countLabel(quantity, SERVICE_UNITS[service.unit].count, language)}</span>
      <button
        type="button"
        onClick={() => onChange(service.id, quantity + 1)}
        disabled={quantity >= MAX_QUANTITY}
        aria-label={copy.more(name)}
      >
        <Icon name="plus" size={18} />
      </button>
    </div>
  )
}

function ServiceRow({
  service,
  quantity,
  language,
  onChange,
}: {
  service: ClinicService
  quantity: number
  language: ClinicLanguage
  onChange: (id: string, quantity: number) => void
}) {
  const ticked = quantity > 0
  const per = service.unit ? SERVICE_UNITS[service.unit].per : null
  return (
    <li className={styles.row} data-ticked={ticked || undefined}>
      <label className={styles.rowLabel}>
        <input
          type="checkbox"
          className={styles.tick}
          checked={ticked}
          onChange={() => onChange(service.id, ticked ? 0 : 1)}
        />
        <Gem />
        <span className={styles.rowBody}>
          <span className={styles.rowLine}>
            <span className={styles.name}>
              <span>{service.name[language]}</span>
            </span>{' '}
            <span className={styles.price}>{formatSum(service.price, language)}</span>
          </span>
          {(service.hint || per) && (
            <span className={styles.rowNotes}>
              <span>{service.hint?.[language]}</span>
              {per && <span className={styles.per}>{per[language]}</span>}
            </span>
          )}
        </span>
      </label>
      {ticked && service.unit && (
        <div className={styles.rowQuantity}>
          <Quantity
            service={service}
            name={service.name[language]}
            quantity={quantity}
            language={language}
            onChange={onChange}
          />
          {quantity > 1 && <span className={styles.price}>{formatSum(service.price * quantity, language)}</span>}
        </div>
      )}
    </li>
  )
}

type SendState = 'idle' | 'copied' | 'failed'

/** What the patient ticked, with the total. Shown beside the price list or in the sheet on phones. */
function PatientList({
  lines,
  language,
  canShare,
  canRestore,
  sendState,
  onChange,
  onSend,
  onRemoveAll,
  onRestore,
}: {
  lines: SelectionLine[]
  language: ClinicLanguage
  canShare: boolean
  canRestore: boolean
  sendState: SendState
  onChange: (id: string, quantity: number) => void
  onSend: () => void
  onRemoveAll: () => void
  onRestore: () => void
}) {
  const copy = CLINIC_COPY[language]

  if (!lines.length) {
    return (
      <div className={styles.listEmpty}>
        <p>{copy.listEmpty}</p>
        {canRestore && (
          <button type="button" className={styles.quietButton} onClick={onRestore}>
            {copy.restore}
          </button>
        )}
      </div>
    )
  }

  return (
    <>
      <ul className={styles.lines}>
        {lines.map((line) => {
          const name = lineName(line, language)
          return (
            <li key={line.service.id}>
              <span className={styles.lineName}>{name}</span>
              <span className={styles.lineAmount}>{formatSum(line.amount, language)}</span>
              <button
                type="button"
                className={styles.lineRemove}
                onClick={() => onChange(line.service.id, 0)}
                aria-label={copy.remove(name)}
              >
                <Icon name="close" size={16} />
              </button>
              <Quantity
                service={line.service}
                name={name}
                quantity={line.quantity}
                language={language}
                onChange={onChange}
              />
            </li>
          )
        })}
      </ul>
      <div className={styles.listFoot}>
        <p className={styles.total}>
          <span>
            {copy.total}
            <small>{countLabel(lines.length, SERVICE_COUNT, language)}</small>
          </span>
          <strong>{formatSum(selectionTotal(lines), language)}</strong>
        </p>
        <p className={styles.listNote}>
          {copy.showAtDesk} {copy.finalPrice}
        </p>
        <div className={styles.listActions}>
          <CallLink language={language} className={styles.callButton}>
            {copy.call}
          </CallLink>
          <button type="button" className={styles.sendButton} onClick={onSend}>
            <Icon name={sendState === 'copied' ? 'check' : canShare ? 'share' : 'copy'} size={18} />
            {sendState === 'copied' ? copy.copied : canShare ? copy.send : copy.copy}
          </button>
        </div>
        {sendState === 'failed' && <p className={styles.listNote}>{copy.copyFailed}</p>}
        <button type="button" className={styles.quietButton} onClick={onRemoveAll}>
          {copy.removeAll}
        </button>
      </div>
    </>
  )
}

export default function ClinicServices() {
  const [language, setLanguage] = useState<ClinicLanguage>('ru')
  const [query, setQuery] = useState('')
  const [selection, setSelection] = useState<Selection>({})
  const [removed, setRemoved] = useState<Selection | null>(null)
  const [activeSection, setActiveSection] = useState(SECTIONS[0].id)
  const [searchAway, setSearchAway] = useState(false)
  const [canShare, setCanShare] = useState(false)
  const [sendState, setSendState] = useState<SendState>('idle')
  const searchRef = useRef<HTMLInputElement>(null)
  const tabsRef = useRef<HTMLDivElement>(null)
  const sheetRef = useRef<HTMLDialogElement>(null)

  const copy = CLINIC_COPY[language]
  const found = findServices(query)
  const visibleSections = filterSections(SECTIONS, found)
  // While searching, the section being read may be gone; then the first one shown is current.
  const currentSection = visibleSections.some((section) => section.id === activeSection)
    ? activeSection
    : visibleSections[0]?.id
  const lines = selectionLines(SECTIONS, selection)
  const total = formatSum(selectionTotal(lines), language)
  const tickedCount = countLabel(lines.length, SERVICE_COUNT, language)

  useEffect(() => {
    // A shared link carries its language; otherwise the visitor's last choice applies.
    const fromLink = new URLSearchParams(window.location.search).get('lang')
    const wanted = isClinicLanguage(fromLink) ? fromLink : readStored('localStorage', LANGUAGE_KEY)
    if (isClinicLanguage(wanted)) setLanguage(wanted)
    setSelection(parseSelection(SECTIONS, readStored('sessionStorage', LIST_KEY)))
    setCanShare(typeof navigator.share === 'function')
  }, [])

  // Which section is being read, and whether the search field has scrolled out of view.
  useEffect(() => {
    let frame = 0
    const update = () => {
      frame = 0
      const sections = [...document.querySelectorAll<HTMLElement>('[data-clinic-section]')]
      if (sections.length) {
        const atEnd =
          window.scrollY > 0 && window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4
        const reached = sections.filter((section) => section.getBoundingClientRect().top <= 140)
        setActiveSection((atEnd ? sections[sections.length - 1] : (reached[reached.length - 1] ?? sections[0])).id)
      }
      setSearchAway((searchRef.current?.getBoundingClientRect().bottom ?? 0) < 0)
    }
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  // On narrow phones the tabs can be wider than the screen: keep the current one in view.
  useEffect(() => {
    const tabs = tabsRef.current
    const current = tabs?.querySelector<HTMLElement>('[aria-current]')
    if (!tabs || !current) return
    tabs.scrollTo({ left: current.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - current.offsetWidth) / 2 })
  }, [currentSection, language, searchAway])

  function chooseLanguage(next: ClinicLanguage) {
    setLanguage(next)
    writeStored('localStorage', LANGUAGE_KEY, next)
  }

  function replaceSelection(next: Selection) {
    // Emptying the list, on purpose or by a slip, can be undone.
    const emptied = Object.keys(next).length === 0 && lines.length > 0
    setRemoved(emptied ? selection : null)
    setSelection(next)
    setSendState('idle')
    writeStored('sessionStorage', LIST_KEY, JSON.stringify(next))
  }

  function changeQuantity(id: string, quantity: number) {
    replaceSelection(withQuantity(selection, id, quantity))
  }

  async function sendList() {
    const link = `${window.location.origin}${window.location.pathname}${language === 'ru' ? '' : `?lang=${language}`}`
    const text = [
      'Diamond Infinity Medical Clinic',
      ...lines.map((line) => {
        const times = line.quantity > 1 ? ` × ${line.quantity}` : ''
        return `${lineName(line, language)}${times}: ${formatSum(line.amount, language)}`
      }),
      `${copy.total}: ${total}`,
      link,
    ].join('\n')
    if (canShare) {
      try {
        await navigator.share({ text })
        return
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(text)
      setSendState('copied')
    } catch {
      setSendState('failed')
    }
  }

  function goToSection(event: React.MouseEvent, id: string) {
    const section = document.getElementById(id)
    if (!section) return
    // Without a history entry per tap, "back" still leaves the page.
    event.preventDefault()
    section.scrollIntoView()
    window.history.replaceState(window.history.state, '', `#${id}`)
  }

  // On a phone the keyboard covers half the screen: bring the field to the top so results show.
  function makeRoomForResults() {
    if (window.innerWidth >= 1000) return
    // The browser scrolls to the field on its own first; wait for the keyboard, then place it.
    setTimeout(() => searchRef.current?.scrollIntoView({ block: 'start' }), 260)
  }

  const patientList = (
    <PatientList
      lines={lines}
      language={language}
      canShare={canShare}
      canRestore={removed !== null}
      sendState={sendState}
      onChange={changeQuantity}
      onSend={sendList}
      onRemoveAll={() => replaceSelection({})}
      onRestore={() => removed && replaceSelection(removed)}
    />
  )

  return (
    // data-own-languages: the panel's automatic translator must not touch this page.
    <main className={styles.page} lang={language} data-own-languages data-has-list={lines.length > 0 || undefined}>
      <header className={styles.hero}>
        <div className={styles.heroInner}>
          <div className={styles.topline}>
            <div className={styles.languages} role="group" aria-label={copy.language}>
              {CLINIC_LANGUAGES.map((option) => (
                <button
                  key={option}
                  type="button"
                  lang={option}
                  aria-label={LANGUAGE_NAMES[option].full}
                  aria-pressed={language === option}
                  onClick={() => chooseLanguage(option)}
                >
                  {LANGUAGE_NAMES[option].short}
                </button>
              ))}
            </div>
            <CallLink language={language} className={styles.callTop}>
              <span className={styles.callWord}>{copy.call}</span>
              <span className={styles.callNumber}>{PHONE.shown}</span>
            </CallLink>
          </div>

          <p className={styles.lockup} lang="en">
            <Image
              className={styles.emblem}
              src="/venues/diamond-infinity-emblem.webp"
              alt=""
              width={720}
              height={491}
              loading="eager"
              fetchPriority="high"
              unoptimized
            />
            <span className={styles.wordmark}>
              <span className={styles.wordPrimary}>Diamond</span> <span className={styles.wordSecondary}>Infinity</span>{' '}
              <span className={styles.tagline}>Medical Clinic</span>
            </span>
          </p>

          <h1 className={styles.title}>{copy.title}</h1>

          <div className={styles.search} role="search">
            <Icon name="search" size={20} />
            <input
              ref={searchRef}
              type="text"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              aria-label={copy.search}
              placeholder={copy.searchPlaceholder}
              value={query}
              onFocus={makeRoomForResults}
              onChange={(event) => setQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') setQuery('')
                if (event.key === 'Enter') event.currentTarget.blur()
              }}
            />
            {query && (
              <button
                type="button"
                aria-label={copy.clearSearch}
                onClick={() => {
                  setQuery('')
                  searchRef.current?.focus()
                }}
              >
                <Icon name="close" size={18} />
              </button>
            )}
          </div>
        </div>

        <svg className={styles.pulse} viewBox="0 0 4000 30" preserveAspectRatio="xMidYMax slice" aria-hidden="true" focusable="false">
          <path d="M0 23H1972l7-3 7 6 8-23 9 26 7-13 5 7H4000" />
        </svg>
      </header>

      <nav className={styles.nav} aria-label={copy.sections}>
        <div className={styles.navInner}>
          <div className={styles.tabs} ref={tabsRef}>
            {SECTIONS.map((section) => {
              const available = visibleSections.some((visible) => visible.id === section.id)
              return (
                <a
                  key={section.id}
                  href={available ? `#${section.id}` : undefined}
                  aria-disabled={!available || undefined}
                  aria-current={currentSection === section.id ? 'true' : undefined}
                  onClick={(event) => goToSection(event, section.id)}
                >
                  {section.title[language]}
                </a>
              )
            })}
          </div>
          {searchAway && (
            <button
              type="button"
              className={styles.navSearch}
              onClick={() => searchRef.current?.focus()}
              aria-label={copy.search}
            >
              <Icon name="search" size={20} />
            </button>
          )}
        </div>
      </nav>

      <div className={styles.layout}>
        <div className={styles.services} data-searching={found !== null || undefined}>
          <p className={styles.srOnly} role="status">
            {found ? copy.found(countLabel(found.size, SERVICE_COUNT, language)) : ''}
          </p>

          {!found && (
            <p className={styles.howTo}>
              <Gem />
              {copy.howTo}
            </p>
          )}

          {visibleSections.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className={styles.section}
              aria-labelledby={`${section.id}-title`}
              data-clinic-section
            >
              <h2 id={`${section.id}-title`}>{section.title[language]}</h2>
              <p className={styles.note}>{section.note[language]}</p>
              {section.groups.map((group) => (
                <div key={group.id} className={styles.group}>
                  {group.title && <h3>{group.title[language]}</h3>}
                  <ul>
                    {group.services.map((service) => (
                      <ServiceRow
                        key={service.id}
                        service={service}
                        quantity={selection[service.id] ?? 0}
                        language={language}
                        onChange={changeQuantity}
                      />
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          ))}

          {visibleSections.length === 0 && (
            <div className={styles.nothing}>
              <h2>{copy.nothingTitle(query.trim())}</h2>
              <p>{copy.nothingText}</p>
              <button type="button" className={styles.quietButton} onClick={() => setQuery('')}>
                {copy.showAll}
              </button>
            </div>
          )}
        </div>

        <aside className={styles.aside} aria-labelledby="clinic-list-title">
          <div className={styles.asideInner}>
            <h2 id="clinic-list-title">{copy.list}</h2>
            {patientList}
          </div>
        </aside>
      </div>

      <footer className={styles.footer}>
        <p className={styles.footerName} lang="en">
          Diamond Infinity Medical Clinic
        </p>
        <CallLink language={language} className={styles.footerCall}>
          {PHONE.shown}
        </CallLink>
        <p>
          {copy.finalPrice} {copy.advice}
        </p>
        <p className={styles.credit}>{copy.credit}</p>
      </footer>

      <p className={styles.srOnly} role="status">
        {lines.length > 0 ? `${tickedCount}, ${total}` : ''}
      </p>

      {lines.length > 0 && (
        <div className={styles.bar}>
          <button type="button" aria-haspopup="dialog" onClick={() => sheetRef.current?.showModal()}>
            <span className={styles.barSum}>
              <span>{tickedCount}</span>
              <strong>{total}</strong>
            </span>
            <span className={styles.barAction}>{copy.openList}</span>
          </button>
        </div>
      )}

      <dialog
        ref={sheetRef}
        className={styles.sheet}
        aria-labelledby="clinic-sheet-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close()
        }}
      >
        <div className={styles.sheetInner}>
          <div className={styles.sheetHead}>
            <h2 id="clinic-sheet-title">{copy.list}</h2>
            <button type="button" onClick={() => sheetRef.current?.close()} aria-label={copy.close}>
              <Icon name="close" size={20} />
            </button>
          </div>
          {patientList}
        </div>
      </dialog>
    </main>
  )
}
