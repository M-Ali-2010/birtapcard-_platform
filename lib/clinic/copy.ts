import type { ClinicLanguage, CountForms } from './services'

/** Interface texts of the clinic price list. Calm and plain, as the clinic's brand book asks. */
type ClinicCopy = {
  title: string
  language: string
  search: string
  searchPlaceholder: string
  clearSearch: string
  sections: string
  howTo: string
  found: (services: string) => string
  nothingTitle: (query: string) => string
  nothingText: string
  showAll: string
  list: string
  listEmpty: string
  openList: string
  close: string
  fewer: (name: string) => string
  more: (name: string) => string
  remove: (name: string) => string
  total: string
  /** Fits a button; `callClinic` is the full phrase for screen readers. */
  call: string
  callClinic: string
  send: string
  copy: string
  copied: string
  copyFailed: string
  removeAll: string
  restore: string
  showAtDesk: string
  finalPrice: string
  advice: string
  credit: string
}

export const LANGUAGE_NAMES: Record<ClinicLanguage, { short: string; full: string }> = {
  ru: { short: 'Рус', full: 'Русский' },
  uz: { short: 'O‘zb', full: 'O‘zbekcha' },
  en: { short: 'Eng', full: 'English' },
}

export const SERVICE_COUNT: CountForms = {
  ru: ['услуга', 'услуги', 'услуг'],
  uz: 'xizmat',
  en: ['service', 'services'],
}

export const CLINIC_COPY: Record<ClinicLanguage, ClinicCopy> = {
  ru: {
    title: 'Услуги и цены',
    language: 'Язык',
    search: 'Поиск по услугам',
    searchPlaceholder: 'Врач, анализ или процедура',
    clearSearch: 'Очистить поиск',
    sections: 'Разделы',
    howTo: 'Отметьте нужное, и мы посчитаем сумму.',
    found: (services) => `Найдено: ${services}`,
    nothingTitle: (query) => `По запросу «${query}» ничего нет`,
    nothingText: 'Попробуйте другое слово или посмотрите все услуги.',
    showAll: 'Показать все услуги',
    list: 'Ваш список',
    listEmpty: 'Отметьте нужные услуги, и здесь появится общая сумма.',
    openList: 'Открыть список',
    close: 'Закрыть',
    fewer: (name) => `Уменьшить количество: ${name}`,
    more: (name) => `Увеличить количество: ${name}`,
    remove: (name) => `Убрать из списка: ${name}`,
    total: 'Итого',
    call: 'Позвонить',
    callClinic: 'Позвонить в клинику',
    send: 'Отправить',
    copy: 'Скопировать',
    copied: 'Скопировано',
    copyFailed: 'Не получилось скопировать. Покажите этот экран администратору.',
    removeAll: 'Убрать всё',
    restore: 'Вернуть список',
    showAtDesk: 'Покажите этот список администратору клиники.',
    finalPrice: 'Точную стоимость подтвердит администратор.',
    advice: 'Перед процедурой проконсультируйтесь с врачом.',
    credit: 'Электронный прайс BirTapCard',
  },
  uz: {
    title: 'Xizmatlar va narxlar',
    language: 'Til',
    search: 'Xizmatlarni qidirish',
    searchPlaceholder: 'Shifokor, tahlil yoki muolaja',
    clearSearch: 'Qidiruvni tozalash',
    sections: 'Bo‘limlar',
    howTo: 'Keraklisini belgilang, summani biz hisoblaymiz.',
    found: (services) => `Topildi: ${services}`,
    nothingTitle: (query) => `«${query}» bo‘yicha hech narsa topilmadi`,
    nothingText: 'Boshqa so‘z bilan urinib ko‘ring yoki barcha xizmatlarni ko‘ring.',
    showAll: 'Barcha xizmatlarni ko‘rsatish',
    list: 'Sizning ro‘yxatingiz',
    listEmpty: 'Kerakli xizmatlarni belgilang, umumiy summa shu yerda chiqadi.',
    openList: 'Ro‘yxatni ochish',
    close: 'Yopish',
    fewer: (name) => `Sonini kamaytirish: ${name}`,
    more: (name) => `Sonini oshirish: ${name}`,
    remove: (name) => `Ro‘yxatdan olib tashlash: ${name}`,
    total: 'Jami',
    call: 'Qo‘ng‘iroq',
    callClinic: 'Klinikaga qo‘ng‘iroq qilish',
    send: 'Yuborish',
    copy: 'Nusxa olish',
    copied: 'Nusxalandi',
    copyFailed: 'Nusxa olib bo‘lmadi. Bu ekranni administratorga ko‘rsating.',
    removeAll: 'Hammasini olib tashlash',
    restore: 'Ro‘yxatni qaytarish',
    showAtDesk: 'Bu ro‘yxatni klinika administratoriga ko‘rsating.',
    finalPrice: 'Aniq narxni administrator tasdiqlaydi.',
    advice: 'Muolajadan oldin shifokor bilan maslahatlashing.',
    credit: 'BirTapCard elektron narxlar ro‘yxati',
  },
  en: {
    title: 'Services and prices',
    language: 'Language',
    search: 'Search services',
    searchPlaceholder: 'Doctor, test or procedure',
    clearSearch: 'Clear search',
    sections: 'Sections',
    howTo: 'Tick what you need and we’ll add up the total.',
    found: (services) => `Found: ${services}`,
    nothingTitle: (query) => `Nothing found for “${query}”`,
    nothingText: 'Try another word or browse all services.',
    showAll: 'Show all services',
    list: 'Your list',
    listEmpty: 'Tick the services you need and the total will appear here.',
    openList: 'Open list',
    close: 'Close',
    fewer: (name) => `Decrease quantity: ${name}`,
    more: (name) => `Increase quantity: ${name}`,
    remove: (name) => `Remove from list: ${name}`,
    total: 'Total',
    call: 'Call',
    callClinic: 'Call the clinic',
    send: 'Send',
    copy: 'Copy',
    copied: 'Copied',
    copyFailed: 'Couldn’t copy. Show this screen to the receptionist.',
    removeAll: 'Remove all',
    restore: 'Restore the list',
    showAtDesk: 'Show this list to the clinic’s receptionist.',
    finalPrice: 'The receptionist will confirm the final price.',
    advice: 'Talk to a doctor before any procedure.',
    credit: 'Price list by BirTapCard',
  },
}
