import type { ServiceSection } from './services'

/** The clinic's number for patients: as dialled and as shown (with non-breaking spaces). */
export const DIAMOND_INFINITY_PHONE = {
  dial: '+998940904411',
  shown: '+998\u00a094\u00a0090\u00a044\u00a011',
} as const

/**
 * Diamond Infinity Medical Clinic: services and prices for /diamond-infinity.
 *
 * To change a price, edit `price` here and deploy; nothing else needs to change.
 *
 * Put together on 2026-12-25 from the clinic's message, its printed price list and its software.
 * Where they gave different prices, the message and the printed list win. The sources are listed
 * in docs/restaurant-imports/diamond-infinity-services.json, and a unit test checks every line of
 * them against this file. Hints are plain-language explanations, not the clinic's own wording.
 */
export const DIAMOND_INFINITY_SECTIONS: readonly ServiceSection[] = [
  {
    id: 'doctors',
    title: { ru: 'Врачи', uz: 'Shifokorlar', en: 'Doctors' },
    note: { ru: 'Цена за одну консультацию', uz: 'Bitta konsultatsiya narxi', en: 'Price per consultation' },
    groups: [
      {
        id: 'doctors-all',
        services: [
          {
            id: 'obgyn',
            name: { ru: 'Акушер-гинеколог', uz: 'Akusher-ginekolog', en: 'Obstetrician-gynecologist' },
            hint: { ru: 'Женское здоровье и беременность', uz: 'Ayollar salomatligi va homiladorlik', en: 'Women’s health and pregnancy' },
            price: 150_000,
            keywords: 'гинеколог женский врач беременная ҳомиладор аёллар шифокори гинеколог кўриги gynecologist',
          },
          {
            id: 'gyn-oncologist',
            name: { ru: 'Онкогинеколог', uz: 'Onkoginekolog', en: 'Gynecologic oncologist' },
            hint: { ru: 'Новообразования в гинекологии', uz: 'Ginekologik o‘smalar', en: 'Gynecologic tumors' },
            price: 150_000,
            keywords: 'онко гинеколог онколог рак опухоль saraton саратон ўсма onkolog cancer',
          },
          {
            id: 'pediatrician',
            name: { ru: 'Педиатр', uz: 'Pediatr', en: 'Pediatrician' },
            hint: { ru: 'Здоровье детей', uz: 'Bolalar salomatligi', en: 'Children’s health' },
            price: 150_000,
            keywords: 'детский врач ребёнок дети болалар шифокори бола bola педиатр кўриги kids child',
          },
          {
            id: 'urologist',
            name: { ru: 'Уролог', uz: 'Urolog', en: 'Urologist' },
            hint: { ru: 'Почки, мочевой пузырь, мужское здоровье', uz: 'Buyrak, siydik pufagi, erkaklar salomatligi', en: 'Kidneys, bladder, men’s health' },
            price: 150_000,
            keywords: 'мужской врач простата простатит цистит эркаклар шифокори prostata',
          },
          {
            id: 'dentist',
            name: { ru: 'Стоматолог', uz: 'Stomatolog', en: 'Dentist' },
            hint: { ru: 'Зубы и дёсны', uz: 'Tish va milk', en: 'Teeth and gums' },
            price: 150_000,
            keywords: 'зубной врач зуб зубов тиш доктори tish doktori tooth',
          },
          {
            id: 'ophthalmologist',
            name: { ru: 'Офтальмолог', uz: 'Oftalmolog', en: 'Ophthalmologist' },
            hint: { ru: 'Глаза и зрение', uz: 'Ko‘z va ko‘rish qobiliyati', en: 'Eyes and vision' },
            price: 150_000,
            keywords: 'окулист глазной врач глаз кўз доктори okulist eye',
          },
          {
            id: 'mammologist',
            name: { ru: 'Маммолог', uz: 'Mammolog', en: 'Breast specialist' },
            hint: { ru: 'Здоровье молочных желёз', uz: 'Ko‘krak bezi salomatligi', en: 'Breast health' },
            price: 150_000,
            keywords: 'грудь груди кўкрак маммолог кўриги mammologist',
          },
          {
            id: 'ent',
            name: { ru: 'Отоларинголог', uz: 'Otolaringolog', en: 'ENT doctor' },
            fullName: { ru: 'Отоларинголог (ЛОР)', uz: 'Otolaringolog (LOR)', en: 'ENT doctor' },
            hint: { ru: 'ЛОР: ухо, горло, нос', uz: 'LOR: quloq, tomoq, burun', en: 'Ear, nose and throat' },
            price: 150_000,
            keywords: 'лор оториноларинголог отолоринголог уши горла қулоқ томоқ бурун',
          },
          {
            id: 'dermatologist',
            name: { ru: 'Дерматолог', uz: 'Dermatolog', en: 'Dermatologist' },
            hint: { ru: 'Кожа, волосы, ногти', uz: 'Teri, soch va tirnoqlar', en: 'Skin, hair and nails' },
            price: 100_000,
            keywords: 'кожный врач кожи тери дерматолог кўриги',
          },
          {
            id: 'surgeon',
            name: { ru: 'Хирург', uz: 'Xirurg', en: 'Surgeon' },
            hint: { ru: 'Осмотр и хирургическое лечение', uz: 'Ko‘rik va jarrohlik davosi', en: 'Examination and surgical care' },
            price: 100_000,
            keywords: 'операция jarroh жарроҳ хирург кўриги',
          },
        ],
      },
    ],
  },
  {
    id: 'ultrasound',
    title: { ru: 'УЗИ', uz: 'UZI', en: 'Ultrasound' },
    note: { ru: 'Цена за одно исследование', uz: 'Bitta tekshiruv narxi', en: 'Price per examination' },
    groups: [
      {
        id: 'ultrasound-main',
        services: [
          {
            id: 'us-general',
            name: { ru: 'Общее УЗИ', uz: 'Umumiy UZI', en: 'General ultrasound' },
            price: 150_000,
            keywords: 'умумий узи ультразвук ультразвуковое исследование utt ultratovush tekshiruvi',
          },
          {
            id: 'us-follicles',
            name: { ru: 'Фолликулометрия', uz: 'Follikulometriya', en: 'Folliculometry' },
            hint: { ru: 'Наблюдение за ростом фолликулов', uz: 'Follikullar o‘sishini kuzatish', en: 'Tracking follicle growth' },
            price: 50_000,
            keywords: 'фолликулы фоликулалар фоликулометрия овуляция ovulyatsiya яичники',
          },
        ],
      },
      {
        id: 'ultrasound-organs',
        title: { ru: 'По органам', uz: 'A’zolar bo‘yicha', en: 'By organ' },
        services: [
          {
            id: 'us-thyroid',
            name: { ru: 'Щитовидная железа', uz: 'Qalqonsimon bez', en: 'Thyroid' },
            fullName: { ru: 'УЗИ щитовидной железы', uz: 'Qalqonsimon bez UZI', en: 'Thyroid ultrasound' },
            price: 100_000,
            keywords: 'щитовидка щитовидки қалқонсимон без зоб buqoq буқоқ',
          },
          {
            id: 'us-breast',
            name: { ru: 'Молочные железы', uz: 'Ko‘krak bezlari', en: 'Breasts' },
            fullName: { ru: 'УЗИ молочных желёз', uz: 'Ko‘krak bezlari UZI', en: 'Breast ultrasound' },
            price: 100_000,
            keywords: 'грудь груди кўкрак текшируви',
          },
          {
            id: 'us-liver',
            name: { ru: 'Печень и желчный пузырь', uz: 'Jigar va o‘t qopi', en: 'Liver and gallbladder' },
            fullName: { ru: 'УЗИ печени и желчного пузыря', uz: 'Jigar va o‘t qopi UZI', en: 'Liver and gallbladder ultrasound' },
            price: 100_000,
            keywords: 'жигар ва ўт қопи желчный желчь o‘t pufagi',
          },
          {
            id: 'us-pancreas',
            name: { ru: 'Поджелудочная железа', uz: 'Oshqozon osti bezi', en: 'Pancreas' },
            fullName: { ru: 'УЗИ поджелудочной железы', uz: 'Oshqozon osti bezi UZI', en: 'Pancreas ultrasound' },
            price: 100_000,
            keywords: 'ошқозон ости бези поджелудка панкреас',
          },
          {
            id: 'us-kidneys',
            name: { ru: 'Почки', uz: 'Buyraklar', en: 'Kidneys' },
            fullName: { ru: 'УЗИ почек', uz: 'Buyraklar UZI', en: 'Kidney ultrasound' },
            price: 100_000,
            keywords: 'почка бўйрак текшируви',
          },
          {
            id: 'us-uterus',
            name: { ru: 'Матка', uz: 'Bachadon', en: 'Uterus' },
            fullName: { ru: 'УЗИ матки', uz: 'Bachadon UZI', en: 'Uterus ultrasound' },
            price: 100_000,
            keywords: 'бачадон текшируви гинекологическое узи',
          },
        ],
      },
    ],
  },
  {
    id: 'labs',
    title: { ru: 'Анализы', uz: 'Tahlillar', en: 'Lab tests' },
    note: {
      ru: 'Биохимию, гормоны и TORCH считаем за каждую позицию',
      uz: 'Biokimyo, gormonlar va TORCH: narx bitta ko‘rsatkich uchun',
      en: 'Blood chemistry, hormones and TORCH are priced per item',
    },
    groups: [
      {
        id: 'labs-blood',
        title: { ru: 'Кровь', uz: 'Qon', en: 'Blood' },
        services: [
          {
            id: 'cbc',
            name: { ru: 'Общий анализ крови', uz: 'Umumiy qon tahlili', en: 'Complete blood count' },
            hint: { ru: 'Гемоглобин, лейкоциты, тромбоциты', uz: 'Gemoglobin, leykotsitlar, trombotsitlar', en: 'Hemoglobin, white cells, platelets' },
            price: 100_000,
            keywords: 'оак клинический умумий қон таҳлили cbc',
          },
          {
            id: 'biochemistry',
            name: { ru: 'Биохимия крови', uz: 'Qon biokimyosi', en: 'Blood chemistry' },
            hint: { ru: 'Например, сахар или холестерин', uz: 'Masalan, qand yoki xolesterin', en: 'For example, glucose or cholesterol' },
            price: 50_000,
            unit: 'indicator',
            keywords: 'биохимический глюкоза билирубин алт аст креатинин мочевина белок печёночные пробы қон биохимияси қанд biochemistry sugar',
          },
          {
            id: 'blood-group',
            name: { ru: 'Группа крови и резус', uz: 'Qon guruhi va rezus', en: 'Blood type and Rh' },
            price: 100_000,
            keywords: 'группа и резус крови резус-фактор қон гуруҳи rezus-omil factor',
          },
          {
            id: 'clotting',
            name: { ru: 'Свёртываемость', uz: 'Qon ivishi', en: 'Clotting time' },
            fullName: { ru: 'Свёртываемость крови', uz: 'Qon ivishi tahlili', en: 'Blood clotting time' },
            hint: { ru: 'Как быстро сворачивается кровь', uz: 'Qon qancha tez ivishini ko‘rsatadi', en: 'How fast the blood clots' },
            price: 50_000,
            keywords: 'свёрт сворачиваемость қон ивиши',
          },
          {
            id: 'coagulogram',
            name: { ru: 'Коагулограмма', uz: 'Koagulogramma', en: 'Coagulation panel' },
            hint: { ru: 'Подробный анализ свёртываемости', uz: 'Qon ivishining batafsil tahlili', en: 'Detailed clotting analysis' },
            price: 100_000,
            keywords: 'гемостазиограмма мно пти протромбин фибриноген coagulogram',
          },
          {
            id: 'hba1c',
            name: { ru: 'Гликированный гемоглобин', uz: 'Glikirlangan gemoglobin', en: 'Glycated hemoglobin (HbA1c)' },
            hint: { ru: 'Средний уровень сахара за 2–3 месяца', uz: 'So‘nggi 2–3 oydagi o‘rtacha qand miqdori', en: 'Average blood sugar over 2–3 months' },
            price: 155_000,
            keywords: 'гликозилированный гликриновый гликолизированный сахар диабет қандли диабет qandli diabet',
          },
          {
            id: 'ferritin',
            name: { ru: 'Ферритин', uz: 'Ferritin', en: 'Ferritin' },
            fullName: { ru: 'Анализ на ферритин', uz: 'Ferritin tahlili', en: 'Ferritin test' },
            hint: { ru: 'Запас железа в организме', uz: 'Organizmdagi temir zaxirasi', en: 'Iron stores in the body' },
            price: 200_000,
            keywords: 'железо анемия темир камқонлик kamqonlik',
          },
          {
            id: 'rheumatic',
            name: { ru: 'Ревмопробы', uz: 'Revmoproba', en: 'Rheumatic tests' },
            hint: { ru: 'Проверка на ревматические заболевания', uz: 'Revmatik kasalliklarga tekshiruv', en: 'Screening for rheumatic conditions' },
            price: 340_000,
            keywords: 'ревмопроба ревматизм суставы ревматоидный фактор асло срб бўғим bo‘g‘im',
          },
        ],
      },
      {
        id: 'labs-hormones',
        title: { ru: 'Гормоны и витамины', uz: 'Gormonlar va vitaminlar', en: 'Hormones and vitamins' },
        services: [
          {
            id: 'hormones',
            name: { ru: 'Гормоны', uz: 'Gormonlar', en: 'Hormones' },
            fullName: { ru: 'Анализ на гормоны', uz: 'Gormonlar tahlili', en: 'Hormone test' },
            hint: { ru: 'Например, гормоны щитовидной железы', uz: 'Masalan, qalqonsimon bez gormonlari', en: 'For example, thyroid hormones' },
            price: 150_000,
            unit: 'hormone',
            keywords: 'гормоны в крови ттг т3 т4 пролактин тестостерон эстрадиол прогестерон фсг лг кортизол tsh',
          },
          {
            id: 'hcg',
            name: { ru: 'ХГЧ', uz: 'XGCh', en: 'hCG' },
            fullName: { ru: 'Анализ на ХГЧ', uz: 'XGCh tahlili', en: 'hCG test' },
            hint: { ru: 'Гормон беременности', uz: 'Homiladorlik gormoni', en: 'Pregnancy hormone' },
            price: 250_000,
            keywords: 'беременность беременна ҳомиладорлик',
          },
          {
            id: 'insulin',
            name: { ru: 'Инсулин', uz: 'Insulin', en: 'Insulin' },
            fullName: { ru: 'Анализ на инсулин', uz: 'Insulin tahlili', en: 'Insulin test' },
            hint: { ru: 'Гормон, который регулирует сахар', uz: 'Qondagi qandni boshqaradigan gormon', en: 'The hormone that regulates blood sugar' },
            price: 150_000,
            keywords: 'инсилин сахар диабет',
          },
          {
            id: 'vitamin-d',
            name: { ru: 'Витамин D', uz: 'D vitamini', en: 'Vitamin D' },
            fullName: { ru: 'Анализ на витамин D', uz: 'D vitamini tahlili', en: 'Vitamin D test' },
            price: 180_000,
            keywords: 'вит д витамин д д3 d3',
          },
          {
            id: 'vitamin-b12',
            name: { ru: 'Витамин B12', uz: 'B12 vitamini', en: 'Vitamin B12' },
            fullName: { ru: 'Анализ на витамин B12', uz: 'B12 vitamini tahlili', en: 'Vitamin B12 test' },
            price: 160_000,
            keywords: 'вит б12 в12 витамин б',
          },
        ],
      },
      {
        id: 'labs-infections',
        title: { ru: 'Инфекции', uz: 'Infeksiyalar', en: 'Infections' },
        services: [
          {
            id: 'torch',
            name: { ru: 'TORCH-инфекции', uz: 'TORCH infeksiyalari', en: 'TORCH infections' },
            fullName: { ru: 'Анализ на TORCH-инфекции', uz: 'TORCH infeksiyalari tahlili', en: 'TORCH infections test' },
            hint: {
              ru: 'Токсоплазма, краснуха, цитомегаловирус, герпес',
              uz: 'Toksoplazma, qizilcha, sitomegalovirus, gerpes',
              en: 'Toxoplasma, rubella, cytomegalovirus, herpes',
            },
            price: 150_000,
            unit: 'infection',
            keywords: 'торч токсоплазмоз цмв қизилча',
          },
          {
            id: 'hiv',
            name: { ru: 'ВИЧ', uz: 'OIV', en: 'HIV' },
            fullName: { ru: 'Анализ на ВИЧ', uz: 'OIV tahlili', en: 'HIV test' },
            price: 200_000,
            keywords: 'спид оитс oits одам иммунитет aids vich spid',
          },
          {
            id: 'hepatitis-a',
            name: { ru: 'Гепатит A', uz: 'Gepatit A', en: 'Hepatitis A' },
            fullName: { ru: 'Анализ на гепатит A', uz: 'Gepatit A tahlili', en: 'Hepatitis A test' },
            price: 150_000,
            keywords: 'гепатит а желтуха sariq сариқ',
          },
          {
            id: 'hepatitis-b',
            name: { ru: 'Гепатит B', uz: 'Gepatit B', en: 'Hepatitis B' },
            fullName: { ru: 'Анализ на гепатит B', uz: 'Gepatit B tahlili', en: 'Hepatitis B test' },
            price: 150_000,
            keywords: 'гепатит в б желтуха sariq сариқ',
          },
          {
            id: 'hepatitis-c',
            name: { ru: 'Гепатит C', uz: 'Gepatit C', en: 'Hepatitis C' },
            fullName: { ru: 'Анализ на гепатит C', uz: 'Gepatit C tahlili', en: 'Hepatitis C test' },
            price: 150_000,
            keywords: 'гепатит с ц желтуха sariq сариқ',
          },
          {
            id: 'syphilis',
            name: { ru: 'Сифилис', uz: 'Sifilis', en: 'Syphilis' },
            fullName: { ru: 'Анализ на сифилис', uz: 'Sifilis tahlili', en: 'Syphilis test' },
            price: 150_000,
            keywords: 'rw рв реакция вассермана zaxm захм',
          },
          {
            id: 'fungus',
            name: { ru: 'Грибок', uz: 'Zamburug‘', en: 'Fungal infection' },
            fullName: { ru: 'Анализ на грибок', uz: 'Zamburug‘ tahlili', en: 'Fungal infection test' },
            price: 150_000,
            keywords: 'грибковая микоз кандида замбуруғ fungus',
          },
        ],
      },
      {
        id: 'labs-other',
        title: { ru: 'Другие анализы', uz: 'Boshqa tahlillar', en: 'Other tests' },
        services: [
          {
            id: 'urinalysis',
            name: { ru: 'Общий анализ мочи', uz: 'Umumiy siydik tahlili', en: 'Urinalysis' },
            hint: { ru: 'Работа почек и мочевых путей', uz: 'Buyrak va siydik yo‘llari holati', en: 'Kidneys and urinary tract' },
            price: 80_000,
            keywords: 'оам моча пешоб peshob сийдик таҳлили urine',
          },
          {
            id: 'smear',
            name: { ru: 'Мазок', uz: 'Surtma', en: 'Smear test' },
            price: 75_000,
            keywords: 'мазка mazok суртма swab',
          },
          {
            id: 'spermogram',
            name: { ru: 'Спермограмма', uz: 'Spermogramma', en: 'Semen analysis' },
            hint: { ru: 'Оценка мужской фертильности', uz: 'Erkaklar fertilligini baholash', en: 'Male fertility assessment' },
            price: 150_000,
            keywords: 'сперма эякулят spermogram',
          },
        ],
      },
    ],
  },
  {
    id: 'procedures',
    title: { ru: 'Процедуры', uz: 'Muolajalar', en: 'Procedures' },
    note: { ru: 'Цена за одну процедуру', uz: 'Bitta muolaja narxi', en: 'Price per procedure' },
    groups: [
      {
        id: 'procedures-all',
        services: [
          {
            id: 'iv-drip',
            name: { ru: 'Капельница', uz: 'Kapelnitsa', en: 'IV drip' },
            hint: { ru: 'Введение препаратов в вену', uz: 'Dorilarni venaga tomchilab yuborish', en: 'Medication given into a vein' },
            price: 150_000,
            unit: 'procedure',
            keywords: 'система томчи tomchi томизғич infusion',
          },
          {
            id: 'kegel-chair',
            name: { ru: 'Кресло Кегеля', uz: 'Kegel kreslosi', en: 'Kegel chair' },
            hint: { ru: 'Укрепление мышц тазового дна', uz: 'Chanoq tubi mushaklarini mustahkamlash', en: 'Pelvic floor muscle training' },
            price: 150_000,
            unit: 'session',
            keywords: 'кегель упражнения кегеля стимуляция',
          },
          {
            id: 'electrophoresis',
            name: { ru: 'Электрофорез', uz: 'Elektroforez', en: 'Electrophoresis' },
            price: 150_000,
            unit: 'procedure',
            keywords: 'электрофарез физиотерапия fizioterapiya',
          },
          {
            id: 'plasmolifting',
            name: { ru: 'Плазмолифтинг', uz: 'Plazmolifting', en: 'Plasmolifting (PRP)' },
            hint: { ru: 'Инъекции собственной плазмы', uz: 'O‘z plazmangiz bilan inyeksiya', en: 'Injections of your own plasma' },
            price: 500_000,
            unit: 'procedure',
            keywords: 'плазма плазмотерапия prp',
          },
          {
            id: 'colposcopy',
            name: { ru: 'Кольпоскопия', uz: 'Kolposkopiya', en: 'Colposcopy' },
            hint: { ru: 'Осмотр шейки матки под увеличением', uz: 'Bachadon bo‘ynini kattalashtirib ko‘rish', en: 'Magnified examination of the cervix' },
            price: 250_000,
            keywords: 'шейка матки бачадон бўйни',
          },
          {
            id: 'cryodestruction',
            name: { ru: 'Криодеструкция', uz: 'Kriodestruksiya', en: 'Cryodestruction' },
            hint: { ru: 'Лечение холодом', uz: 'Sovuq bilan davolash', en: 'Treatment with cold' },
            price: 500_000,
            keywords: 'криотерапия заморозка жидкий азот крио cryotherapy',
          },
          {
            id: 'conization',
            name: { ru: 'Конизация', uz: 'Konizatsiya', en: 'Conization' },
            hint: { ru: 'Операция на шейке матки', uz: 'Bachadon bo‘ynidagi operatsiya', en: 'Surgery on the cervix' },
            price: 2_000_000,
            keywords: 'шейка матки бачадон бўйни',
          },
        ],
      },
    ],
  },
]
