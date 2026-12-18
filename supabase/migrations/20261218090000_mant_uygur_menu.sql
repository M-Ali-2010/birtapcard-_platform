-- Mant Uyg'ur: Uyghur manti restaurant, imported from https://mantuygur.delever.uz/ on 2026-12-18.
-- 6 categories, 22 dishes with delivery-menu prices, ru names and ingredient lists,
-- conservative allergens and self-hosted photos (public/venues/mant-uygur/). uz/en names live in
-- lib/restaurant/venues/mant-uygur.ts. Source data: docs/restaurant-imports/mant-uygur.json.
--
-- Forward-only, no schema changes. Creates the venue only if the slug is free, so running it twice
-- (or after someone created the venue by hand) changes nothing. The venue starts as a draft with a
-- trial subscription and table 1: add staff and tables, then publish it in /restaurant-admin/platform.
-- Guest URL / QR: /restaurant/mant-uygur/table/<number>

do $$
declare
  venue_id uuid;
begin
  if exists (select 1 from public.restaurants where slug = 'mant-uygur') then
    raise notice 'mant-uygur already exists: leaving it untouched';
    return;
  end if;

  insert into public.restaurants(name, slug, description, logo_url, phone, address, is_published, active)
  values ('Mant Uyg''ur', 'mant-uygur', 'Уйгурские манты', '/venues/mant-uygur/logo.webp', '+998 97 456 66 33', null, false, true)
  returning id into venue_id;

  -- Same starter rows as «Создать ресторан» in /restaurant-admin/platform: a trial subscription and table 1.
  insert into public.restaurant_subscriptions(restaurant_id, status, plan_name, starts_at)
  values (venue_id, 'trial', 'restaurant', now());

  insert into public.dining_tables(restaurant_id, table_number) values (venue_id, '1');

  insert into public.menu_categories(restaurant_id, name, slug, sort_order)
  select venue_id, c.name, c.slug, c.sort_order
  from (values
      ('Манты', 'mant-uygur-manty', 0),
      ('Салаты', 'mant-uygur-salaty', 1),
      ('Соусы', 'mant-uygur-sauces', 2),
      ('Хлеб', 'mant-uygur-bread', 3),
      ('Напитки', 'mant-uygur-napitki', 4),
      ('Соки', 'mant-uygur-soki', 5)
  ) c(name, slug, sort_order);

  insert into public.menu_products(restaurant_id, category_id, name, slug, description, portion, allergens, image_url, price_uzs, sort_order)
  select venue_id, mc.id, p.name, p.slug, p.description, p.portion, p.allergens, p.image_url, p.price_uzs, p.sort_order
  from (values
      ('mant-uygur-manty', 'Манты с тыквой', 'mant-uygur-manti-with-pumpkin', 'Тыква, лук, яйцо, специи, растительный жир, мука, вода', '80 г', array['gluten', 'eggs']::text[], '/venues/mant-uygur/manti-with-pumpkin.webp', 9000, 0),
      ('mant-uygur-manty', 'Ханум с мясом', 'mant-uygur-khanum-with-meat', 'Картофель, жир, лук, мука, яйцо, томатная паста, специи, говядина', '300 г', array['gluten', 'eggs']::text[], '/venues/mant-uygur/khanum-with-meat.webp', 30000, 1),
      ('mant-uygur-manty', 'Манты по домашнему с фаршем', 'mant-uygur-homemade-manty-with-minced-meat', 'Баранина, говядина, картофель, курдюк, лук, мука, яйцо, специи', '80 г', array['gluten', 'eggs']::text[], '/venues/mant-uygur/homemade-manty-with-minced-meat.webp', 12000, 2),
      ('mant-uygur-manty', 'Манты с бараниной', 'mant-uygur-manti-with-lamb', 'Баранина, курдюк, лук, мука, яйцо, специи', '80 г', array['gluten', 'eggs']::text[], '/venues/mant-uygur/manti-with-lamb.webp', 17000, 3),
      ('mant-uygur-manty', 'Манты с говядиной', 'mant-uygur-manty-with-beef', 'Говядина, жир, лук, мука, яйцо, специи', '80 г', array['gluten', 'eggs']::text[], '/venues/mant-uygur/manty-with-beef.webp', 14000, 4),
      ('mant-uygur-manty', 'Манты с рубленной телятиной и картофелем', 'mant-uygur-manti-with-chopped-veal-and-potatoes', 'Говядина, картофель, лук, тесто, специи', '80 г', array['gluten', 'eggs']::text[], '/venues/mant-uygur/manti-with-chopped-veal-and-potatoes.webp', 14000, 5),
      ('mant-uygur-manty', 'Манты с джусаем и мясом', 'mant-uygur-manti-with-chinese-chives-and-meat', 'Китайский душистый лук, говядина, специи', '75 г', array['gluten', 'eggs']::text[], '/venues/mant-uygur/manti-with-chinese-chives-and-meat.webp', 12000, 6),
      ('mant-uygur-manty', 'Манты с картофелем и шпинатом', 'mant-uygur-manti-with-potatoes-and-spinach', 'Картофель, шпинат, лук, яйцо, мука, вода, специи, растительный жир', '75 г', array['gluten', 'eggs']::text[], '/venues/mant-uygur/manti-with-potatoes-and-spinach.webp', 12000, 7),
      ('mant-uygur-manty', 'Манты с говядиной и тыквой', 'mant-uygur-manti-with-beef-and-pumpkin', 'Говядина, тыква, специи, тесто', '75 г', array['gluten', 'eggs']::text[], '/venues/mant-uygur/manti-with-beef-and-pumpkin.webp', 12000, 8),
      ('mant-uygur-salaty', 'Соленое ассорти', 'mant-uygur-assorted-pickles', 'Капуста, помидоры, огурцы, специи', '200 г', '{}'::text[], '/venues/mant-uygur/assorted-pickles.webp', 15000, 0),
      ('mant-uygur-salaty', 'Весенний салат', 'mant-uygur-spring-salad', 'Редиска, сметана, кефир, зелень, огурец', '200 г', array['milk']::text[], '/venues/mant-uygur/spring-salad.webp', 15000, 1),
      ('mant-uygur-salaty', 'Салат ачичук', 'mant-uygur-spicy-green-salad', 'Помидоры, лук, огурец, укроп', '200 г', array['spicy']::text[], '/venues/mant-uygur/spicy-green-salad.webp', 15000, 2),
      ('mant-uygur-sauces', 'Перец острый', 'mant-uygur-perec-ostryj', null, '35 г', array['spicy']::text[], '/venues/mant-uygur/perec-ostryj.webp', 5000, 0),
      ('mant-uygur-sauces', 'Катык', 'mant-uygur-katyq', 'Кисломолочный продукт', '100 г', array['milk']::text[], '/venues/mant-uygur/katyq.webp', 5000, 1),
      ('mant-uygur-sauces', 'Томатный соус', 'mant-uygur-tomato-sauce', 'Томатная паста, луковая поджарка', '80 г', '{}'::text[], '/venues/mant-uygur/tomato-sauce.webp', 5000, 2),
      ('mant-uygur-sauces', 'Соус Лозижон', 'mant-uygur-lozijon-sauce', 'Паприка, острый перец, чеснок, кунжут, растительное масло', '35 г', array['spicy']::text[], '/venues/mant-uygur/lozijon-sauce.webp', 5000, 3),
      ('mant-uygur-bread', 'Лепёшка', 'mant-uygur-flatbread', 'Пшеничная мука, вода, растительное масло, соль, дрожжи, сахар', '100 г', array['gluten']::text[], '/venues/mant-uygur/flatbread.webp', 4000, 1),
      ('mant-uygur-napitki', 'Компот, 0,5 л', 'mant-uygur-compote-05l', 'Сухофрукты, вода, сахар', '0,5 л', '{}'::text[], '/venues/mant-uygur/compote-05l.webp', 10000, 0),
      ('mant-uygur-napitki', 'Компот, 1 л', 'mant-uygur-compote-1l', 'Сухофрукты, вода, сахар', '1 л', '{}'::text[], '/venues/mant-uygur/compote-1l.webp', 20000, 1),
      ('mant-uygur-napitki', 'Айс ти, 1 л', 'mant-uygur-ice-tea-1-l', null, '1 л', '{}'::text[], '/venues/mant-uygur/ice-tea-1-l.webp', 20000, 2),
      ('mant-uygur-napitki', 'Айс ти, 0,5 л', 'mant-uygur-iced-tea-05-l', null, '0,5 л', '{}'::text[], '/venues/mant-uygur/iced-tea-05-l.webp', 10000, 3),
      ('mant-uygur-soki', 'Гранатовый сок', 'mant-uygur-granatovyj-sok', null, '330 мл', '{}'::text[], '/venues/mant-uygur/granatovyj-sok.webp', 35000, 0)
  ) p(category_slug, name, slug, description, portion, allergens, image_url, price_uzs, sort_order)
  join public.menu_categories mc on mc.restaurant_id = venue_id and mc.slug = p.category_slug;
end $$;
