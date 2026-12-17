-- Diamond Infinity Medical Clinic: weekly patient meal menu (view-only).
-- Seeds the venue ONLY on a database where it does not exist yet (a fresh or staging project).
-- In production the clinic was entered by hand in the admin panel (one category per day, the meal
-- in the dish name, photos), so this whole block is skipped there and touches nothing: no rename,
-- no duplicate dishes, the QR link /restaurant/diamond-infinity/table/1 keeps working as before.
--
-- No schema changes. Ordering is disabled for this venue in lib/restaurant/venue-modes.ts, so
-- prices are 0 (the source menu has none). The guest page understands both this seed's category
-- slugs ("mon-breakfast" …) and the admin-panel layout (lib/restaurant/weekly-menu.ts).
-- The venue is created as a draft; publish it in /restaurant-admin/platform.

do $$
begin
  if exists (select 1 from public.restaurants where slug = 'diamond-infinity') then
    raise notice 'diamond-infinity already exists: leaving its admin-panel menu untouched';
    return;
  end if;

  insert into public.restaurants(name, slug, description, logo_url, is_published, active)
  values ('Diamond Infinity', 'diamond-infinity', 'Меню питания на неделю', '/venues/diamond-infinity-icon.png', false, true)
  on conflict (slug) do update set
    name = excluded.name,
    description = excluded.description,
    logo_url = excluded.logo_url,
    active = true;

  insert into public.dining_tables(restaurant_id, table_number)
  select r.id, '1' from public.restaurants r
  where r.slug = 'diamond-infinity'
  on conflict (restaurant_id, table_number) do nothing;

  insert into public.menu_categories(restaurant_id, name, slug, sort_order)
  select r.id, c.name, c.slug, c.position from public.restaurants r
  cross join (values
    ('Понедельник: завтрак', 'mon-breakfast', 11), ('Понедельник: обед', 'mon-lunch', 12), ('Понедельник: ужин', 'mon-dinner', 14),
    ('Вторник: завтрак', 'tue-breakfast', 21), ('Вторник: обед', 'tue-lunch', 22), ('Вторник: ужин', 'tue-dinner', 24),
    ('Среда: завтрак', 'wed-breakfast', 31), ('Среда: обед', 'wed-lunch', 32), ('Среда: ужин', 'wed-dinner', 34),
    ('Четверг: завтрак', 'thu-breakfast', 41), ('Четверг: обед', 'thu-lunch', 42), ('Четверг: ужин', 'thu-dinner', 44),
    ('Пятница: завтрак', 'fri-breakfast', 51), ('Пятница: обед', 'fri-lunch', 52), ('Пятница: ужин', 'fri-dinner', 54),
    ('Суббота: завтрак', 'sat-breakfast', 61), ('Суббота: обед', 'sat-lunch', 62), ('Суббота: гарниры', 'sat-sides', 63), ('Суббота: ужин', 'sat-dinner', 64),
    ('Воскресенье: завтрак', 'sun-breakfast', 71), ('Воскресенье: обед', 'sun-lunch', 72), ('Воскресенье: ужин', 'sun-dinner', 74)
  ) c(name, slug, position)
  where r.slug = 'diamond-infinity'
  on conflict (restaurant_id, slug) do update set
    name = excluded.name, sort_order = excluded.sort_order, active = true, deleted_at = null;

  insert into public.menu_products(restaurant_id, category_id, name, slug, price_uzs, sort_order)
  select r.id, c.id, p.name, p.slug, 0, p.position
  from public.restaurants r
  cross join (values
    ('mon-breakfast', 'Омлет', 'mon-omlet', 1),
    ('mon-breakfast', 'Баурсаки', 'mon-baursaki', 2),
    ('mon-lunch', 'Борщ', 'mon-borshch', 1),
    ('mon-dinner', 'Кавоб', 'mon-kavob', 1),
    ('tue-breakfast', 'Каша овсяная', 'tue-kasha-ovsyanaya', 1),
    ('tue-lunch', 'Мастава', 'tue-mastava', 1),
    ('tue-dinner', 'Димлама', 'tue-dimlama', 1),
    ('wed-breakfast', 'Панкейки со сметаной', 'wed-pankeyki-so-smetanoy', 1),
    ('wed-lunch', 'Суп из костей', 'wed-sup-iz-kostey', 1),
    ('wed-dinner', 'Самбуса', 'wed-sambusa', 1),
    ('thu-breakfast', 'Каша манная', 'thu-kasha-mannaya', 1),
    ('thu-lunch', 'Ош', 'thu-osh', 1),
    ('thu-dinner', 'Щи', 'thu-shchi', 1),
    ('fri-breakfast', 'Шакшука', 'fri-shakshuka', 1),
    ('fri-lunch', 'Ошу-орд', 'fri-oshu-ord', 1),
    ('fri-dinner', 'Голубцы', 'fri-golubtsy', 1),
    ('sat-breakfast', 'Рисовая каша', 'sat-risovaya-kasha', 1),
    ('sat-lunch', 'Котлеты', 'sat-kotlety', 1),
    ('sat-lunch', 'Гуляш', 'sat-gulyash', 2),
    ('sat-sides', 'Гречка', 'sat-grechka', 1),
    ('sat-sides', 'Макароны', 'sat-makarony', 2),
    ('sat-sides', 'Пюре', 'sat-pyure', 3),
    ('sat-sides', 'Рис', 'sat-ris', 4),
    ('sat-dinner', 'Тефтели', 'sat-tefteli', 1),
    ('sun-breakfast', 'Блинчики с мясом или творогом', 'sun-blinchiki', 1),
    ('sun-lunch', 'Куриный суп', 'sun-kurinyy-sup', 1),
    ('sun-dinner', 'Чебуреки', 'sun-chebureki', 1)
  ) p(category_slug, name, slug, position)
  join public.menu_categories c on c.restaurant_id = r.id and c.slug = p.category_slug
  where r.slug = 'diamond-infinity'
  on conflict (restaurant_id, slug) do update set
    category_id = excluded.category_id, name = excluded.name, sort_order = excluded.sort_order,
    available = true, deleted_at = null;
end $$;
