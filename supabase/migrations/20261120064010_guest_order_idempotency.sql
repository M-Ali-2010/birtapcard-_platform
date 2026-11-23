-- A guest retry must return the already-created order instead of creating a duplicate.
alter table public.restaurant_orders
  add column if not exists client_request_id uuid;

create unique index if not exists restaurant_orders_client_request
  on public.restaurant_orders (restaurant_id, client_request_id)
  where client_request_id is not null;

-- Replace the old overload so PostgREST has one unambiguous RPC signature.
drop function if exists public.create_public_restaurant_order(text, text, jsonb, text);

create or replace function public.create_public_restaurant_order(
  p_restaurant_slug text,
  p_table_number text,
  p_items jsonb,
  p_customer_note text,
  p_client_request_id uuid
) returns jsonb
language plpgsql
security definer
set search_path = public
as $function$
declare
  v_restaurant public.restaurants%rowtype;
  v_table public.dining_tables%rowtype;
  v_order public.restaurant_orders%rowtype;
  v_item jsonb;
  v_product public.menu_products%rowtype;
  v_quantity integer;
  v_expected_price integer;
  v_modifier_ids uuid[];
  v_modifier_total integer;
  v_modifiers jsonb;
  v_unit_total integer;
  v_total integer := 0;
  v_changes jsonb := '[]'::jsonb;
  v_active_count integer;
  v_category_active boolean;
begin
  if p_client_request_id is null then
    raise exception using errcode = '22023', message = 'Client request ID is required';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 30 then
    raise exception using errcode = '22023', message = 'Invalid order items';
  end if;
  if p_customer_note is not null and length(p_customer_note) > 1000 then
    raise exception using errcode = '22023', message = 'Order note is too long';
  end if;

  select * into v_restaurant from public.restaurants where slug = p_restaurant_slug;
  if not found then
    raise exception using errcode = 'P0002', message = 'Restaurant not found';
  end if;

  select * into v_order from public.restaurant_orders
    where restaurant_id = v_restaurant.id and client_request_id = p_client_request_id;
  if found then
    return jsonb_build_object(
      'id', v_order.id,
      'order_number', v_order.order_number,
      'tracking_token', v_order.tracking_token,
      'duplicate', true
    );
  end if;

  if not v_restaurant.active or not v_restaurant.is_published then
    raise exception using errcode = 'P0002', message = 'Restaurant not accepting orders';
  end if;

  select * into v_table from public.dining_tables
    where restaurant_id = v_restaurant.id and table_number = p_table_number and active
    for share;
  if not found then
    raise exception using errcode = 'P0002', message = 'Table is disabled or unavailable';
  end if;

  -- Validate the full order before inserting anything. The client prices are only
  -- compared for confirmation; all saved prices below still come from the database.
  for v_item in select value from jsonb_array_elements(p_items) loop
    if coalesce(v_item->>'product_id', '') !~* '^[0-9a-f-]{36}$' then
      raise exception using errcode = '22023', message = 'Invalid product ID';
    end if;
    begin
      v_quantity := (v_item->>'quantity')::integer;
      v_expected_price := (v_item->>'expected_unit_price_uzs')::integer;
    exception when others then
      raise exception using errcode = '22023', message = 'Invalid quantity or expected price';
    end;
    if v_quantity < 1 or v_quantity > 50 or v_expected_price < 0 then
      raise exception using errcode = '22023', message = 'Invalid quantity or expected price';
    end if;

    select * into v_product from public.menu_products p
      where p.id = (v_item->>'product_id')::uuid and p.restaurant_id = v_restaurant.id
      for share;
    if not found then
      v_changes := v_changes || jsonb_build_array(jsonb_build_object(
        'product_id', v_item->>'product_id',
        'name', left(coalesce(v_item->>'product_name', 'Блюдо'), 100),
        'available', false
      ));
      continue;
    end if;

    select c.active and c.deleted_at is null into v_category_active
      from public.menu_categories c
      where c.id = v_product.category_id and c.restaurant_id = v_restaurant.id
      for share;
    if not v_product.available or v_product.deleted_at is not null or not coalesce(v_category_active, false) then
      v_changes := v_changes || jsonb_build_array(jsonb_build_object(
        'product_id', v_product.id,
        'name', v_product.name,
        'available', false
      ));
      continue;
    end if;

    select coalesce(array_agg(distinct x::uuid), '{}'::uuid[]) into v_modifier_ids
      from jsonb_array_elements_text(coalesce(v_item->'modifier_ids', '[]'::jsonb)) x;

    perform 1 from public.product_modifier_groups g
      where g.restaurant_id = v_restaurant.id and g.product_id = v_product.id and g.active
      for share;
    perform 1 from public.product_modifiers m
      where m.restaurant_id = v_restaurant.id and m.id = any(v_modifier_ids)
      for share;

    if exists (
      select 1 from unnest(v_modifier_ids) selected(id)
      where not exists (
        select 1 from public.product_modifiers m
        join public.product_modifier_groups g on g.id = m.group_id and g.restaurant_id = m.restaurant_id
        where m.id = selected.id and m.restaurant_id = v_restaurant.id and m.available and g.active and g.product_id = v_product.id
      )
    ) then
      raise exception using errcode = '22023', message = 'Invalid modifier selection';
    end if;
    if exists (
      select 1 from public.product_modifier_groups g
      where g.restaurant_id = v_restaurant.id and g.product_id = v_product.id and g.active
        and ((g.required and (select count(*) from unnest(v_modifier_ids) s(id) join public.product_modifiers m on m.id=s.id where m.group_id=g.id) < greatest(g.min_select, 1))
          or (select count(*) from unnest(v_modifier_ids) s(id) join public.product_modifiers m on m.id=s.id where m.group_id=g.id) > g.max_select)
    ) then
      raise exception using errcode = '22023', message = 'Choose the required options';
    end if;

    select coalesce(sum(m.price_delta_uzs), 0) into v_modifier_total
      from public.product_modifiers m where m.id = any(v_modifier_ids) and m.restaurant_id = v_restaurant.id;
    v_unit_total := v_product.price_uzs + v_modifier_total;
    if v_expected_price <> v_unit_total then
      v_changes := v_changes || jsonb_build_array(jsonb_build_object(
        'product_id', v_product.id,
        'name', v_product.name,
        'available', true,
        'previous_price_uzs', v_expected_price,
        'current_price_uzs', v_unit_total
      ));
    end if;
    v_total := v_total + v_unit_total * v_quantity;
  end loop;

  if jsonb_array_length(v_changes) > 0 then
    raise exception using
      errcode = 'P0001',
      message = 'MENU_CHANGED',
      detail = jsonb_build_object('code', 'MENU_CHANGED', 'changes', v_changes)::text;
  end if;

  select count(*) into v_active_count from public.restaurant_orders
    where restaurant_id = v_restaurant.id and table_id = v_table.id
      and status not in ('completed', 'cancelled') and created_at > now() - interval '10 minutes';
  if v_active_count >= 20 then
    raise exception using errcode = 'P0001', message = 'ORDER_LIMIT_REACHED';
  end if;

  insert into public.restaurant_orders(restaurant_id, table_id, client_request_id, customer_note, total_uzs)
    values (v_restaurant.id, v_table.id, p_client_request_id, nullif(trim(p_customer_note), ''), v_total)
    on conflict (restaurant_id, client_request_id) where client_request_id is not null do nothing
    returning * into v_order;
  if not found then
    select * into v_order from public.restaurant_orders
      where restaurant_id = v_restaurant.id and client_request_id = p_client_request_id;
    return jsonb_build_object(
      'id', v_order.id,
      'order_number', v_order.order_number,
      'tracking_token', v_order.tracking_token,
      'duplicate', true
    );
  end if;

  for v_item in select value from jsonb_array_elements(p_items) loop
    select * into v_product from public.menu_products p
      where p.id = (v_item->>'product_id')::uuid and p.restaurant_id = v_restaurant.id;
    v_quantity := (v_item->>'quantity')::integer;
    select coalesce(array_agg(distinct x::uuid), '{}'::uuid[]) into v_modifier_ids
      from jsonb_array_elements_text(coalesce(v_item->'modifier_ids', '[]'::jsonb)) x;
    select coalesce(sum(m.price_delta_uzs), 0),
      coalesce(jsonb_agg(jsonb_build_object('id',m.id,'name',m.name,'price_delta_uzs',m.price_delta_uzs) order by m.sort_order), '[]'::jsonb)
      into v_modifier_total, v_modifiers
      from public.product_modifiers m where m.id = any(v_modifier_ids) and m.restaurant_id = v_restaurant.id;
    v_unit_total := v_product.price_uzs + v_modifier_total;
    insert into public.restaurant_order_items(restaurant_id, order_id, product_id, product_name, quantity, unit_price_uzs, modifiers, note, line_total_uzs)
      values (v_restaurant.id, v_order.id, v_product.id, v_product.name, v_quantity, v_unit_total, v_modifiers,
        nullif(trim(v_item->>'note'), ''), v_unit_total * v_quantity);
  end loop;

  insert into public.restaurant_order_status_history(restaurant_id, order_id, to_status)
    values (v_restaurant.id, v_order.id, 'new');

  return jsonb_build_object(
    'id', v_order.id,
    'order_number', v_order.order_number,
    'tracking_token', v_order.tracking_token,
    'duplicate', false
  );
end;
$function$;

revoke all on function public.create_public_restaurant_order(text, text, jsonb, text, uuid) from public, anon, authenticated;
grant execute on function public.create_public_restaurant_order(text, text, jsonb, text, uuid) to service_role;
