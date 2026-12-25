import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { CLINIC_COPY, SERVICE_COUNT } from '../../lib/clinic/copy'
import { DIAMOND_INFINITY_PHONE, DIAMOND_INFINITY_SECTIONS as SECTIONS } from '../../lib/clinic/diamond-infinity'
import {
  allServices,
  CLINIC_LANGUAGES,
  countLabel,
  createServiceSearch,
  filterSections,
  formatSum,
  lineName,
  MAX_QUANTITY,
  normalizeSearch,
  parseSelection,
  selectionLines,
  selectionTotal,
  SERVICE_UNITS,
  withQuantity,
} from '../../lib/clinic/services'

const services = allServices(SECTIONS)
const byId = new Map(services.map((service) => [service.id, service]))
const sources = JSON.parse(
  readFileSync(join(__dirname, '../../docs/restaurant-imports/diamond-infinity-services.json'), 'utf8'),
) as { sources: { id: string; lines: { text: string; price_uzs: number; services: string[] }[] }[] }

const find = createServiceSearch(SECTIONS)
const found = (query: string) => [...(find(query) ?? [])]
const plain = (text: string) => text.replace(/\u00a0/g, ' ')

describe('Diamond Infinity price list', () => {
  it('has every line the clinic sent, at the agreed price', () => {
    expect(sources.sources.map((source) => source.lines.length)).toEqual([7, 23, 31])
    for (const source of sources.sources) {
      for (const line of source.lines) {
        for (const id of line.services) {
          expect(byId.get(id)?.price, `${source.id}: ${line.text} → ${id}`).toBe(line.price_uzs)
        }
      }
    }
  })

  it('has nothing the clinic did not send', () => {
    const sent = new Set(sources.sources.flatMap((source) => source.lines.flatMap((line) => line.services)))
    expect(services.filter((service) => !sent.has(service.id)).map((service) => service.id)).toEqual([])
    expect(services).toHaveLength(48)
    expect(byId.size).toBe(services.length)
  })

  it('is fully translated', () => {
    for (const language of CLINIC_LANGUAGES) {
      for (const section of SECTIONS) {
        expect(section.title[language] && section.note[language], section.id).toBeTruthy()
        for (const group of section.groups) if (group.title) expect(group.title[language], group.id).toBeTruthy()
      }
      for (const service of services) {
        expect(service.name[language], `${service.id} name ${language}`).toBeTruthy()
        if (service.hint) expect(service.hint[language], `${service.id} hint ${language}`).toBeTruthy()
        if (service.fullName) expect(service.fullName[language], `${service.id} full name ${language}`).toBeTruthy()
      }
    }
    // Uzbek uses ‘ in o‘/g‘ and ’ for the glottal stop, never the straight apostrophe.
    expect(JSON.stringify(SECTIONS)).not.toContain("'")
    expect(Object.keys(CLINIC_COPY.uz)).toEqual(Object.keys(CLINIC_COPY.ru))
    expect(Object.keys(CLINIC_COPY.en)).toEqual(Object.keys(CLINIC_COPY.ru))
  })

  it('dials the same number it shows', () => {
    expect(DIAMOND_INFINITY_PHONE.shown.replace(/[^+\d]/g, '')).toBe(DIAMOND_INFINITY_PHONE.dial)
    expect(DIAMOND_INFINITY_PHONE.dial).toMatch(/^\+998\d{9}$/)
  })

  it('counts only what the clinic sells by the piece', () => {
    const units = Object.fromEntries(services.filter((service) => service.unit).map((service) => [service.id, service.unit]))
    expect(units).toEqual({
      biochemistry: 'indicator',
      hormones: 'hormone',
      torch: 'infection',
      'kegel-chair': 'session',
      'iv-drip': 'procedure',
      electrophoresis: 'procedure',
      plasmolifting: 'procedure',
    })
  })
})

describe('search', () => {
  it('shows everything for an empty query', () => {
    expect(find('')).toBeNull()
    expect(find('  ')).toBeNull()
    expect(filterSections(SECTIONS, find(''))).toBe(SECTIONS)
  })

  it.each([
    ['лор', ['ent']],
    ['ЛОР врач', ['ent']],
    ['окулист', ['ophthalmologist']],
    ['зубной', ['dentist']],
    ['оак', ['cbc']],
    ['железо', ['ferritin']],
    ['спид', ['hiv']],
    ['торч', ['torch']],
    ['вит д', ['vitamin-d']],
    ['витамин Д', ['vitamin-d']],
    ['б12', ['vitamin-b12']],
    ['узи почек', ['us-kidneys']],
    ['узи щитовидки', ['us-thyroid']],
    ['гепатит б', ['hepatitis-b']],
    ['гепатит в', ['hepatitis-b']],
    ['гепатит с', ['hepatitis-c']],
    ['капельница', ['iv-drip']],
  ])('understands everyday words: %s', (query, ids) => {
    expect(found(query)).toEqual(ids)
  })

  it.each([
    ['бўйрак', 'us-kidneys'],
    ['буйрак', 'us-kidneys'],
    ['buyrak', 'us-kidneys'],
    ['қалқонсимон', 'us-thyroid'],
    ['калконсимон', 'us-thyroid'],
    ["ko'krak", 'us-breast'],
    ['ko‘z', 'ophthalmologist'],
    ['bachadon', 'us-uterus'],
    ['ginekolog', 'obgyn'],
    ['pregnancy', 'hcg'],
    ['UZI', 'us-general'],
  ])('understands Uzbek in both alphabets and English: %s', (query, id) => {
    expect(found(query)).toContain(id)
  })

  it.each([
    ['инсилин', 'insulin'],
    ['гликриновый', 'hba1c'],
    ['электрофарез', 'electrophoresis'],
    ['кагулограмма', 'coagulogram'],
    ['феритин', 'ferritin'],
    ['спермограма', 'spermogram'],
    ['манмолог', 'mammologist'],
    ['щитовидной', 'us-thyroid'],
    ['поджелудочной', 'us-pancreas'],
    ['педиатра', 'pediatrician'],
  ])('forgives typos and endings: %s', (query, id) => {
    expect(found(query)).toContain(id)
  })

  it('finds whole sections and groups by their name', () => {
    expect(found('врачи')).toHaveLength(10)
    expect(found('анализ')).toHaveLength(23)
    expect(found('узи')).toHaveLength(8)
    expect(found('инфекции')).toEqual(expect.arrayContaining(['torch', 'hiv', 'hepatitis-a', 'syphilis', 'fungus']))
  })

  it.each(['мрт', 'экг', 'рентген', 'массаж', 'невролог', 'нефролог', 'кардиолог', 'проктолог', 'косметолог', 'психолог', 'терапевт', 'эндокринолог'])(
    'does not pass off another service as the one asked for: %s',
    (query) => {
      expect(found(query)).toEqual([])
    },
  )

  it('drops sections without results', () => {
    const narrowed = filterSections(SECTIONS, find('лор'))
    expect(narrowed.map((section) => section.id)).toEqual(['doctors'])
    expect(allServices(narrowed)).toHaveLength(1)
  })

  it('folds letters the way people type them', () => {
    expect(normalizeSearch('  Бўйрак — ТЕКШИРУВИ! ')).toBe('буирак текшируви')
    expect(normalizeSearch('Ko‘krak')).toBe(normalizeSearch("ko'krak"))
    expect(normalizeSearch('Свёртываемость')).toBe('свертываемость')
  })
})

describe('the patient’s list', () => {
  it('adds up services and quantities in price-list order', () => {
    let selection = withQuantity({}, 'biochemistry', 3)
    selection = withQuantity(selection, 'us-kidneys', 1)
    selection = withQuantity(selection, 'pediatrician', 1)
    const lines = selectionLines(SECTIONS, selection)
    expect(lines.map((line) => line.service.id)).toEqual(['pediatrician', 'us-kidneys', 'biochemistry'])
    expect(lines.map((line) => lineName(line, 'ru'))).toEqual(['Педиатр', 'УЗИ почек', 'Биохимия крови'])
    expect(selectionTotal(lines)).toBe(150_000 + 100_000 + 3 * 50_000)
  })

  it('removes a service at zero and stops at the maximum', () => {
    expect(withQuantity({ hiv: 1 }, 'hiv', 0)).toEqual({})
    expect(withQuantity({}, 'biochemistry', 99)).toEqual({ biochemistry: MAX_QUANTITY })
  })

  it('never multiplies a service that is sold once', () => {
    expect(selectionTotal(selectionLines(SECTIONS, { conization: 5 }))).toBe(2_000_000)
  })

  it('reads a stored list back and ignores anything broken or outdated', () => {
    expect(parseSelection(SECTIONS, '{"hiv":1,"biochemistry":3}')).toEqual({ hiv: 1, biochemistry: 3 })
    expect(parseSelection(SECTIONS, '{"gone":1,"hiv":-2,"cbc":"x","torch":1.5,"hcg":999}')).toEqual({})
    for (const broken of [null, '', 'nope', '[]', 'null', '42']) expect(parseSelection(SECTIONS, broken)).toEqual({})
  })
})

describe('numbers and words', () => {
  it('writes prices the local way', () => {
    expect(plain(formatSum(2_000_000, 'ru'))).toBe('2 000 000 сум')
    expect(plain(formatSum(50_000, 'uz'))).toBe('50 000 so‘m')
    expect(plain(formatSum(155_000, 'en'))).toBe('155,000 UZS')
  })

  it('declines counted words', () => {
    const ru = (count: number) => countLabel(count, SERVICE_COUNT, 'ru')
    expect([1, 2, 5, 11, 12, 21, 24, 48].map(ru)).toEqual([
      '1 услуга', '2 услуги', '5 услуг', '11 услуг', '12 услуг', '21 услуга', '24 услуги', '48 услуг',
    ])
    expect(countLabel(3, SERVICE_UNITS.indicator.count, 'uz')).toBe('3 ta ko‘rsatkich')
    expect([1, 3].map((count) => countLabel(count, SERVICE_UNITS.session.count, 'en'))).toEqual(['1 session', '3 sessions'])
  })
})
