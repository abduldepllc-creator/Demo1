-- K&K Traders: 6 of 8 - functions for the admin panel, and all permissions.
--
-- Admin functions can only be called with the secret key, which stays on the
-- server. The website checks the admin login before every call.

begin;

-- ------------------------------------------------------------------- login

create function public.admin_login_allowed(p_ip text)
returns boolean
language sql stable
set search_path = ''
as $$
  select count(*) < 10 from public.admin_login_failures
  where ip = p_ip and at > now() - interval '15 minutes';
$$;

create function public.admin_login_failed(p_ip text)
returns void
language sql
set search_path = ''
as $$
  delete from public.admin_login_failures where at < now() - interval '1 day';
  insert into public.admin_login_failures (ip) values (p_ip);
$$;

-- --------------------------------------------------------------- dashboard

create function public.admin_pulse()
returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_build_object(
    'pendingOrders', (select count(*) from public.orders where status = 'pending'),
    'unreadMessages', (select count(*) from public.contact_messages where not is_read),
    'pendingReviews', (select count(*) from public.reviews where not is_approved),
    'latestOrder', (
      select jsonb_build_object('id', id, 'number', order_number, 'name', customer_name, 'total', total)
      from public.orders order by created_at desc limit 1
    )
  );
$$;

-- Days are counted in Pakistani time. Cancelled orders are not sales.
create function public.admin_dashboard(p_days integer default 30)
returns jsonb
language sql stable
set search_path = ''
as $$
  with bounds as (
    select (now() at time zone 'Asia/Karachi')::date as today, least(greatest(p_days, 1), 365) as days
  ),
  sales as (
    select o.*, (o.created_at at time zone 'Asia/Karachi')::date as day
    from public.orders o, bounds b
    where o.status <> 'cancelled'
      and o.created_at >= ((b.today - 2 * b.days + 1)::timestamp at time zone 'Asia/Karachi')
  ),
  period as (select s.* from sales s, bounds b where s.day > b.today - b.days),
  before as (select s.* from sales s, bounds b where s.day <= b.today - b.days)
  select jsonb_build_object(
    'revenue', (select coalesce(sum(total), 0) from period),
    'orders', (select count(*) from period),
    'average', (select coalesce(round(avg(total)), 0) from period),
    'customers', (select count(distinct phone) from period),
    'previousRevenue', (select coalesce(sum(total), 0) from before),
    'previousOrders', (select count(*) from before),
    'daily', (
      select jsonb_agg(jsonb_build_object('day', d.day, 'total', coalesce(t.total, 0), 'orders', coalesce(t.orders, 0)) order by d.day)
      from (select b.today - n as day from bounds b, generate_series(0, b.days - 1) n) d
      left join (select day, sum(total) as total, count(*) as orders from period group by day) t on t.day = d.day
    ),
    'statuses', (
      select coalesce(jsonb_object_agg(status, n), '{}')
      from (select status, count(*) as n from public.orders group by status) s
    ),
    'topProducts', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.quantity desc, t.revenue desc), '[]') from (
        select i.product_name as name, min(i.image_url) as image, min(i.product_id::text) as id,
               sum(i.quantity) as quantity, sum(i.quantity * i.unit_price) as revenue
        from public.order_items i join period p on p.id = i.order_id
        group by i.product_name order by sum(i.quantity) desc, sum(i.quantity * i.unit_price) desc limit 5
      ) t
    ),
    'lowStock', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.stock, t.name), '[]') from (
        select p.id, p.name, v.options, v.stock
        from public.product_variants v join public.products p on p.id = v.product_id
        where p.is_active and v.stock <= (select low_stock_threshold from public.store_settings where id = 1)
        order by v.stock, p.name limit 6
      ) t
    ),
    'recentOrders', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc), '[]') from (
        select id, order_number, customer_name, city, total, status, created_at
        from public.orders order by created_at desc limit 6
      ) t
    )
  );
$$;

-- ------------------------------------------------------------ simple tables

create function public.admin_check_table(p_table text)
returns void
language plpgsql immutable
set search_path = ''
as $$
begin
  if p_table is null or p_table not in
    ('categories', 'coupons', 'popups', 'banners', 'reviews', 'contact_messages', 'subscribers')
  then
    raise exception 'UNKNOWN_TABLE';
  end if;
end;
$$;

create function public.admin_list(
  p_table  text,
  p_search text    default null,
  p_filter text    default null,  -- a column name
  p_value  text    default null,  -- the value it must have
  p_limit  integer default 50,
  p_offset integer default 0
)
returns jsonb
language plpgsql stable
set search_path = ''
as $$
declare
  v_result jsonb;
  v_where  text := 'true';
  v_extra  text := '';
  v_order  text := 't.created_at desc, t.id';
begin
  perform public.admin_check_table(p_table);
  if nullif(trim(p_search), '') is not null then
    v_where := 'strpos(lower(to_jsonb(t)::text), lower(trim($1))) > 0';
  end if;
  if p_filter is not null then
    v_where := v_where || format(' and t.%I::text = $2', p_filter);
  end if;
  if p_table in ('categories', 'banners', 'popups') then
    v_order := 't.sort_order, t.created_at, t.id';
  end if;
  if p_table = 'reviews' then
    v_extra := '|| (select jsonb_build_object(''product_name'', p.name, ''product_slug'', p.slug) from public.products p where p.id = t.product_id)';
  elsif p_table = 'categories' then
    v_extra := '|| jsonb_build_object(''product_count'', (select count(*) from public.products p where p.category_id = t.id))';
  end if;
  execute format(
    'select jsonb_build_object(
       ''items'', coalesce((select jsonb_agg(x.item order by x.n) from (
          select to_jsonb(t) %s as item, row_number() over (order by %s) as n
          from public.%I t where %s order by n limit $3 offset $4
       ) x), ''[]''),
       ''total'', (select count(*) from public.%I t where %s))',
    v_extra, v_order, p_table, v_where, p_table, v_where
  ) into v_result using p_search, p_value, least(greatest(p_limit, 1), 5000), greatest(p_offset, 0);
  return v_result;
end;
$$;

-- Adds a row when p_id is NULL, otherwise changes the given columns.
create function public.admin_save(p_table text, p_id uuid, p_data jsonb)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_columns text;
  v_id      uuid;
begin
  perform public.admin_check_table(p_table);
  select string_agg(format('%I', c.column_name), ', ' order by c.column_name) into v_columns
  from information_schema.columns c
  where c.table_schema = 'public' and c.table_name = p_table
    and p_data ? c.column_name
    and c.column_name not in ('id', 'created_at', 'updated_at', 'used_count');
  if v_columns is null then raise exception 'NOTHING_TO_SAVE'; end if;

  if p_id is null then
    execute format(
      'insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1) returning id',
      p_table, v_columns, v_columns, p_table
    ) into v_id using p_data;
  else
    execute format(
      'update public.%I set (%s) = (select %s from jsonb_populate_record(null::public.%I, $1)) where id = $2 returning id',
      p_table, v_columns, v_columns, p_table
    ) into v_id using p_data, p_id;
    if v_id is null then raise exception 'NOT_FOUND'; end if;
  end if;
  return v_id;
end;
$$;

create function public.admin_delete(p_table text, p_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  perform public.admin_check_table(p_table);
  execute format('delete from public.%I where id = $1', p_table) using p_id;
end;
$$;

create function public.admin_settings()
returns jsonb
language sql stable
set search_path = ''
as $$
  select to_jsonb(s) from public.store_settings s where id = 1;
$$;

create function public.admin_save_settings(p_data jsonb)
returns void
language sql
set search_path = ''
as $$
  update public.store_settings s set
    shipping_fee = n.shipping_fee,
    free_shipping_threshold = n.free_shipping_threshold,
    phone = n.phone, whatsapp = n.whatsapp, email = n.email, address = n.address,
    facebook_url = n.facebook_url, instagram_url = n.instagram_url, tiktok_url = n.tiktok_url,
    announcements = coalesce(n.announcements, '{}'),
    low_stock_threshold = n.low_stock_threshold
  from jsonb_populate_record(null::public.store_settings, p_data) n
  where s.id = 1;
$$;

-- ---------------------------------------------------------------- products

create function public.admin_products(
  p_search   text    default null,
  p_category uuid    default null,
  p_status   text    default null,  -- active, hidden, sale, featured, low, out
  p_limit    integer default 25,
  p_offset   integer default 0
)
returns jsonb
language sql stable
set search_path = ''
as $$
  with recursive cats as (
    select id from public.categories where id = p_category
    union
    select c.id from public.categories c join cats on c.parent_id = cats.id
  ),
  matched as (
    select p.*, c.name as category_name, s.stock, s.variants, s.lowest
    from public.products p
    join public.categories c on c.id = p.category_id
    cross join lateral (
      select coalesce(sum(v.stock), 0) as stock, count(*) as variants, coalesce(min(v.stock), 0) as lowest
      from public.product_variants v where v.product_id = p.id
    ) s
    where (p_category is null or p.category_id in (select id from cats))
      and (nullif(trim(p_search), '') is null
        or strpos(lower(p.name), lower(trim(p_search))) > 0
        or exists (select 1 from public.product_variants v
                   where v.product_id = p.id and strpos(lower(v.sku), lower(trim(p_search))) > 0))
      and case p_status
        when 'active' then p.is_active
        when 'hidden' then not p.is_active
        when 'sale' then p.compare_at_price is not null
        when 'featured' then p.is_featured
        when 'out' then s.stock = 0
        when 'low' then s.lowest <= (select low_stock_threshold from public.store_settings where id = 1)
        else true
      end
  )
  select jsonb_build_object(
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'name', m.name, 'slug', m.slug, 'price', m.price,
        'compare_at_price', m.compare_at_price, 'is_active', m.is_active, 'is_featured', m.is_featured,
        'category_name', m.category_name, 'stock', m.stock, 'variants', m.variants,
        'image', (select i.url from public.product_images i where i.product_id = m.id order by i.sort_order, i.id limit 1)
      ) order by m.created_at desc, m.id)
      from (select * from matched order by created_at desc, id
            limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0)) m
    ), '[]'),
    'total', (select count(*) from matched)
  );
$$;

create function public.admin_product(p_id uuid)
returns jsonb
language sql stable
set search_path = ''
as $$
  select to_jsonb(p) - 'search_vector' || jsonb_build_object(
    'images', coalesce((
      select jsonb_agg(jsonb_build_object('url', i.url, 'alt', i.alt) order by i.sort_order, i.id)
      from public.product_images i where i.product_id = p.id
    ), '[]'),
    'variants', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', v.id, 'sku', v.sku, 'options', v.options, 'price', v.price, 'stock', v.stock
      ) order by v.sort_order, v.id)
      from public.product_variants v where v.product_id = p.id
    ), '[]')
  )
  from public.products p where p.id = p_id;
$$;

-- Saves a product with its photos and variants in one step.
-- Each existing variant carries stock_was, the stock the admin saw. Only the
-- difference is applied, so pieces sold while editing are not brought back.
create function public.admin_save_product(p_id uuid, p_data jsonb)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid := p_id;
  d    public.products := jsonb_populate_record(null::public.products, p_data);
begin
  if jsonb_array_length(coalesce(p_data -> 'variants', '[]')) = 0 then
    raise exception 'NO_VARIANTS';
  end if;

  if v_id is null then
    insert into public.products (
      category_id, name, slug, short_description, description, price, compare_at_price,
      specs, keywords, is_featured, is_active
    ) values (
      d.category_id, d.name, d.slug, d.short_description, d.description, d.price, d.compare_at_price,
      coalesce(d.specs, '{}'), coalesce(d.keywords, ''), coalesce(d.is_featured, false), coalesce(d.is_active, true)
    ) returning id into v_id;
  else
    update public.products set
      category_id = d.category_id, name = d.name, slug = d.slug,
      short_description = d.short_description, description = d.description,
      price = d.price, compare_at_price = d.compare_at_price,
      specs = coalesce(d.specs, '{}'), keywords = coalesce(d.keywords, ''),
      is_featured = coalesce(d.is_featured, false), is_active = coalesce(d.is_active, true)
    where id = v_id;
    if not found then raise exception 'NOT_FOUND'; end if;
  end if;

  delete from public.product_images where product_id = v_id;
  insert into public.product_images (product_id, url, alt, sort_order)
  select v_id, x.item ->> 'url', nullif(trim(x.item ->> 'alt'), ''), x.n
  from jsonb_array_elements(coalesce(p_data -> 'images', '[]')) with ordinality as x(item, n);

  delete from public.product_variants
  where product_id = v_id and id not in (
    select (x ->> 'id')::uuid from jsonb_array_elements(p_data -> 'variants') x where x ->> 'id' is not null
  );
  update public.product_variants v set
    sku = nullif(trim(x.item ->> 'sku'), ''),
    options = coalesce(x.item -> 'options', '{}'),
    price = (x.item ->> 'price')::integer,
    stock = greatest(0, v.stock + (x.item ->> 'stock')::integer - (x.item ->> 'stock_was')::integer),
    sort_order = x.n
  from jsonb_array_elements(p_data -> 'variants') with ordinality as x(item, n)
  where v.product_id = v_id and v.id = (x.item ->> 'id')::uuid;
  insert into public.product_variants (product_id, sku, options, price, stock, sort_order)
  select v_id, nullif(trim(x.item ->> 'sku'), ''), coalesce(x.item -> 'options', '{}'),
         (x.item ->> 'price')::integer, (x.item ->> 'stock')::integer, x.n
  from jsonb_array_elements(p_data -> 'variants') with ordinality as x(item, n)
  where x.item ->> 'id' is null;

  return v_id;
end;
$$;

create function public.admin_delete_product(p_id uuid)
returns void
language sql
set search_path = ''
as $$
  delete from public.products where id = p_id;
$$;

create function public.admin_flag_product(p_id uuid, p_active boolean default null, p_featured boolean default null)
returns void
language sql
set search_path = ''
as $$
  update public.products set
    is_active = coalesce(p_active, is_active), is_featured = coalesce(p_featured, is_featured)
  where id = p_id;
$$;

create function public.admin_inventory(p_search text default null, p_low boolean default false, p_limit integer default 50, p_offset integer default 0)
returns jsonb
language sql stable
set search_path = ''
as $$
  with matched as (
    select v.id, v.sku, v.options, v.stock, v.sort_order, p.id as product_id, p.name,
           (select i.url from public.product_images i where i.product_id = p.id order by i.sort_order, i.id limit 1) as image
    from public.product_variants v join public.products p on p.id = v.product_id
    where (nullif(trim(p_search), '') is null
        or strpos(lower(p.name), lower(trim(p_search))) > 0
        or strpos(lower(v.sku), lower(trim(p_search))) > 0)
      and (not p_low or v.stock <= (select low_stock_threshold from public.store_settings where id = 1))
  )
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(to_jsonb(m) order by m.name, m.sort_order, m.id) from (
      select * from matched order by name, sort_order, id
      limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0)
    ) m), '[]'),
    'total', (select count(*) from matched)
  );
$$;

-- Adds to or takes from the stock and returns the new number.
create function public.admin_adjust_stock(p_variant_id uuid, p_change integer)
returns integer
language sql
set search_path = ''
as $$
  update public.product_variants set stock = greatest(0, stock + p_change)
  where id = p_variant_id returning stock;
$$;

-- ------------------------------------------------------------------ orders

create function public.admin_orders(
  p_status text    default null,
  p_search text    default null,
  p_limit  integer default 25,
  p_offset integer default 0
)
returns jsonb
language sql stable
set search_path = ''
as $$
  with matched as (
    select o.id, o.order_number, o.customer_name, o.phone, o.city, o.total, o.status, o.created_at,
           (select sum(i.quantity) from public.order_items i where i.order_id = o.id) as items
    from public.orders o
    where (p_status is null or o.status = p_status)
      and (nullif(trim(p_search), '') is null
        or strpos(lower(o.order_number || ' ' || o.customer_name || ' ' || o.phone || ' ' || o.city), lower(trim(p_search))) > 0)
  )
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(to_jsonb(m) order by m.created_at desc, m.id) from (
      select * from matched order by created_at desc, id
      limit least(greatest(p_limit, 1), 5000) offset greatest(p_offset, 0)
    ) m), '[]'),
    'total', (select count(*) from matched),
    'counts', (select coalesce(jsonb_object_agg(status, n), '{}')
               from (select status, count(*) as n from public.orders group by status) s)
  );
$$;

create function public.admin_order(p_id uuid)
returns jsonb
language sql stable
set search_path = ''
as $$
  select to_jsonb(o) - 'access_token' - 'idempotency_key' || jsonb_build_object(
    'items', coalesce((
      select jsonb_agg(to_jsonb(i) order by i.product_name, i.id) from public.order_items i where i.order_id = o.id
    ), '[]'),
    'previous_orders', (select count(*) from public.orders x where x.phone = o.phone and x.id <> o.id)
  )
  from public.orders o where o.id = p_id;
$$;

-- Cancelling puts the stock and the discount code back. Reopening a cancelled
-- order takes them again, or fails with OUT_OF_STOCK.
create function public.admin_set_order_status(p_id uuid, p_status text)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_order public.orders;
  v_sign  integer := 0;
begin
  select * into v_order from public.orders where id = p_id for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_order.status = p_status then return; end if;

  if p_status = 'cancelled' then v_sign := 1;
  elsif v_order.status = 'cancelled' then v_sign := -1;
  end if;

  if v_sign <> 0 then
    perform 1 from public.product_variants
     where id in (select variant_id from public.order_items where order_id = p_id)
     order by id for update;
    if v_sign = -1 and exists (
      select 1 from public.order_items i left join public.product_variants v on v.id = i.variant_id
      where i.order_id = p_id and coalesce(v.stock, 0) < i.quantity
    ) then
      raise exception 'OUT_OF_STOCK';
    end if;
    update public.product_variants v set stock = v.stock + v_sign * i.quantity
      from public.order_items i where i.order_id = p_id and i.variant_id = v.id;
    update public.coupons set used_count = greatest(0, used_count - v_sign)
     where code = v_order.coupon_code;
  end if;

  update public.orders set status = p_status where id = p_id;
end;
$$;

create function public.admin_update_order(p_id uuid, p_data jsonb)
returns void
language sql
set search_path = ''
as $$
  update public.orders set
    customer_name = trim(p_data ->> 'customer_name'),
    phone = public.normalize_phone(p_data ->> 'phone'),
    address = trim(p_data ->> 'address'),
    city = trim(p_data ->> 'city'),
    province = trim(p_data ->> 'province'),
    admin_note = nullif(trim(p_data ->> 'admin_note'), '')
  where id = p_id;
$$;

-- Only cancelled orders, whose stock is already back.
create function public.admin_delete_order(p_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
begin
  delete from public.orders where id = p_id and status = 'cancelled';
  if not found then raise exception 'ORDER_NOT_CANCELLED'; end if;
end;
$$;

create function public.admin_customers(p_search text default null, p_limit integer default 25, p_offset integer default 0)
returns jsonb
language sql stable
set search_path = ''
as $$
  with people as (
    select phone,
           (array_agg(customer_name order by created_at desc))[1] as name,
           (array_agg(email order by created_at desc) filter (where email is not null))[1] as email,
           (array_agg(city order by created_at desc))[1] as city,
           count(*) as orders,
           coalesce(sum(total) filter (where status <> 'cancelled'), 0) as spent,
           max(created_at) as last_order
    from public.orders group by phone
  ),
  matched as (
    select * from people
    where nullif(trim(p_search), '') is null
       or strpos(lower(concat_ws(' ', name, phone, email, city)), lower(trim(p_search))) > 0
  )
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(to_jsonb(m) order by m.last_order desc) from (
      select * from matched order by last_order desc
      limit least(greatest(p_limit, 1), 5000) offset greatest(p_offset, 0)
    ) m), '[]'),
    'total', (select count(*) from matched)
  );
$$;

-- -------------------------------------------------------------- permissions
-- The complete list of what visitors may call. Everything else needs the
-- secret key.

revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function
  public.product_card(public.products),
  public.get_store_settings(),
  public.get_categories(),
  public.get_products(text, text, integer, integer, boolean, boolean, boolean, text[], text, text, integer, integer),
  public.get_product(text),
  public.get_product_slugs(integer),
  public.get_cart_variants(uuid[]),
  public.place_order(uuid, jsonb, jsonb, integer, text),
  public.get_order(uuid),
  public.track_order(text, text),
  public.send_contact_message(text, text, text, text),
  public.get_reviews(text),
  public.submit_review(text, text, integer, text, text),
  public.get_banners(),
  public.get_popups(),
  public.get_catalog_version(),
  public.subscribe(text),
  public.check_coupon(text, integer)
to anon, authenticated;

grant execute on all functions in schema public to service_role;

commit;
