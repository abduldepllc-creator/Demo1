-- K&K Traders: 8 of 9 - payments, live order tracking and more ways to shop.
--
-- * Bank transfer, Easypaisa and JazzCash next to cash on delivery, and
--   whether an order is paid
-- * courier and tracking number, and a history with times for every order
-- * customers can cancel an order until it is confirmed
-- * best sellers, top rated products and the newest reviews
-- * "tell me when it is back" for sold-out products
-- * an end time for the sale, and how many days a delivery takes
-- * orders taken by phone can be entered in the admin panel

begin;

-- ---------------------------------------------------------------- settings

alter table public.store_settings
  add column cod_enabled       boolean not null default true,
  -- What the customer needs to send the money: bank, name and number. A method
  -- without details is not offered.
  add column bank_details      text check (length(bank_details) <= 500),
  add column easypaisa_details text check (length(easypaisa_details) <= 500),
  add column jazzcash_details  text check (length(jazzcash_details) <= 500),
  add column delivery_days_min integer not null default 2 check (delivery_days_min >= 0),
  add column delivery_days_max integer not null default 5,
  -- The home page counts down to this moment. NULL means no countdown.
  add column sale_ends_at      timestamptz,
  add constraint store_settings_delivery_days_check check (delivery_days_max >= delivery_days_min);

create or replace function public.get_store_settings()
returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_build_object(
    'shippingFee', shipping_fee,
    'freeShippingThreshold', free_shipping_threshold,
    'phone', phone,
    'whatsapp', whatsapp,
    'email', email,
    'address', address,
    'facebookUrl', facebook_url,
    'instagramUrl', instagram_url,
    'tiktokUrl', tiktok_url,
    'announcements', to_jsonb(announcements),
    'saleEndsAt', case when sale_ends_at > now() then sale_ends_at end,
    'deliveryDays', jsonb_build_array(delivery_days_min, delivery_days_max),
    -- Only the payment methods that are open.
    'payments', jsonb_strip_nulls(jsonb_build_object(
      'cod', case when cod_enabled then '' end,
      'bank', bank_details,
      'easypaisa', easypaisa_details,
      'jazzcash', jazzcash_details
    ))
  )
  from public.store_settings where id = 1;
$$;

create or replace function public.admin_save_settings(p_data jsonb)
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
    low_stock_threshold = n.low_stock_threshold,
    cod_enabled = coalesce(n.cod_enabled, true),
    bank_details = n.bank_details,
    easypaisa_details = n.easypaisa_details,
    jazzcash_details = n.jazzcash_details,
    delivery_days_min = coalesce(n.delivery_days_min, s.delivery_days_min),
    delivery_days_max = coalesce(n.delivery_days_max, s.delivery_days_max),
    sale_ends_at = n.sale_ends_at
  from jsonb_populate_record(null::public.store_settings, p_data) n
  where s.id = 1;
$$;

-- ------------------------------------------------------------------ orders

alter table public.orders
  drop constraint orders_payment_method_check,
  drop constraint orders_channel_check,
  add constraint orders_payment_method_check check (payment_method in ('cod', 'bank', 'easypaisa', 'jazzcash')),
  add constraint orders_channel_check check (channel in ('website', 'whatsapp', 'phone')),
  add column payment_status  text not null default 'unpaid' check (payment_status in ('unpaid', 'paid')),
  add column courier         text check (length(courier) <= 60),
  add column tracking_number text check (length(tracking_number) <= 60),
  add column tracking_url    text check (tracking_url ~ '^https://' and length(tracking_url) <= 500),
  add column cancelled_by    text check (cancelled_by in ('customer', 'shop'));

comment on column public.orders.channel is
  'website, whatsapp when the customer sent the order as a WhatsApp message, or phone when the shop entered it.';

-- Cash is collected with the delivery, so those orders were paid. Done before
-- the triggers exist and without touching updated_at.
alter table public.orders disable trigger set_updated_at;
update public.orders set payment_status = 'paid' where status = 'delivered';
update public.orders set cancelled_by = 'shop' where status = 'cancelled';
alter table public.orders enable trigger set_updated_at;

-- The admin panel watches the newest change.
create index orders_updated_idx on public.orders (updated_at desc);

-- What happened to an order and when.
create table public.order_events (
  id       bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  event    text not null check (event in ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled', 'paid', 'unpaid')),
  at       timestamptz not null default now()
);
create index order_events_order_idx on public.order_events (order_id, id);
alter table public.order_events enable row level security;
revoke all on public.order_events from anon, authenticated;
grant all on public.order_events to service_role;

insert into public.order_events (order_id, event, at)
select id, 'pending', created_at from public.orders;
insert into public.order_events (order_id, event, at)
select id, status, updated_at from public.orders where status <> 'pending';

create function public.order_changing()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status <> old.status then
    if new.status = 'cancelled' then
      new.cancelled_by := coalesce(new.cancelled_by, 'shop');
    else
      new.cancelled_by := null;
    end if;
    -- The rider brings the cash back.
    if new.status = 'delivered' and new.payment_method = 'cod' then
      new.payment_status := 'paid';
    end if;
  end if;
  return new;
end;
$$;
create trigger order_changing before update on public.orders
  for each row execute function public.order_changing();

create function public.order_changed()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_events (order_id, event) values (new.id, new.status);
    return null;
  end if;
  if new.status <> old.status then
    insert into public.order_events (order_id, event) values (new.id, new.status);
  end if;
  if new.payment_status <> old.payment_status then
    insert into public.order_events (order_id, event) values (new.id, new.payment_status);
  end if;
  return null;
end;
$$;
create trigger order_changed after insert or update on public.orders
  for each row execute function public.order_changed();

create function public.order_history(p_order_id uuid)
returns jsonb
language sql stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('event', event, 'at', at) order by id), '[]')
  from public.order_events where order_id = p_order_id;
$$;

create or replace function public.order_json(o public.orders)
returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_build_object(
    'orderNumber', o.order_number,
    'status', o.status,
    'channel', o.channel,
    'paymentMethod', o.payment_method,
    'paymentStatus', o.payment_status,
    'courier', o.courier,
    'trackingNumber', o.tracking_number,
    'trackingUrl', o.tracking_url,
    'cancelledBy', o.cancelled_by,
    'updatedAt', o.updated_at,
    'history', public.order_history(o.id),
    'customerName', o.customer_name,
    'city', o.city,
    'subtotal', o.subtotal,
    'couponCode', o.coupon_code,
    'discount', o.discount,
    'shippingFee', o.shipping_fee,
    'total', o.total,
    'createdAt', o.created_at,
    'items', (
      select jsonb_agg(jsonb_build_object(
        'variantId', i.variant_id,
        'slug', (select p.slug from public.products p where p.id = i.product_id and p.is_active),
        'name', i.product_name,
        'options', i.options,
        'image', i.image_url,
        'unitPrice', i.unit_price,
        'quantity', i.quantity
      ) order by i.product_name, i.id)
      from public.order_items i where i.order_id = o.id
    )
  );
$$;

-- Same as before, plus the way of paying. New problem: PAYMENT_INVALID.
create or replace function public.place_order(
  p_idempotency_key uuid,
  p_customer        jsonb,   -- {name, phone, email, address, city, province, notes, payment}
  p_items           jsonb,   -- [{variantId, quantity}]
  p_expected_total  integer, -- the total the customer saw
  p_coupon          text default null
)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_order    public.orders;
  v_settings public.store_settings;
  v_lines    integer;
  v_found    integer;
  v_short    boolean;
  v_subtotal bigint;
  v_shipping integer;
  v_coupon   jsonb;
  v_discount integer := 0;
  v_payment  text := coalesce(nullif(p_customer ->> 'payment', ''), 'cod');
begin
  -- A repeated submit waits here, then gets the order that already exists.
  perform pg_advisory_xact_lock(hashtextextended(p_idempotency_key::text, 0));
  select * into v_order from public.orders where idempotency_key = p_idempotency_key;
  if found then
    return jsonb_build_object('orderNumber', v_order.order_number, 'accessToken', v_order.access_token);
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 100 then
    raise exception 'CART_EMPTY';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_items) as x("variantId" uuid, quantity integer)
    where x."variantId" is null or x.quantity is null or x.quantity not between 1 and 100
  ) then
    raise exception 'ITEM_UNAVAILABLE';
  end if;

  -- Lock the variants in a fixed order so two orders cannot sell the same
  -- last piece and cannot block each other.
  perform 1 from public.product_variants
   where id in (select x."variantId" from jsonb_to_recordset(p_items) as x("variantId" uuid))
   order by id
   for update;

  with wanted as (
    select x."variantId" as id, sum(x.quantity) as quantity
    from jsonb_to_recordset(p_items) as x("variantId" uuid, quantity integer)
    group by x."variantId"
  )
  select count(*), count(p.id), coalesce(bool_or(v.stock < w.quantity), false),
         coalesce(sum(coalesce(v.price, p.price)::bigint * w.quantity), 0)
    into v_lines, v_found, v_short, v_subtotal
    from wanted w
    left join public.product_variants v on v.id = w.id
    left join public.products p on p.id = v.product_id and p.is_active;

  if v_found <> v_lines then raise exception 'ITEM_UNAVAILABLE'; end if;
  if v_short then raise exception 'OUT_OF_STOCK'; end if;

  if nullif(trim(p_coupon), '') is not null then
    -- Locked, so a code with one use left cannot be used by two orders.
    perform 1 from public.coupons where code = upper(trim(p_coupon)) for update;
    v_coupon := public.check_coupon(p_coupon, v_subtotal::integer);
    if not (v_coupon ->> 'ok')::boolean then raise exception 'COUPON_INVALID'; end if;
    v_discount := (v_coupon ->> 'discount')::integer;
  end if;

  select * into v_settings from public.store_settings where id = 1;
  -- A method is only open while its account details are filled in.
  if (case v_payment
    when 'cod' then not v_settings.cod_enabled
    when 'bank' then v_settings.bank_details is null
    when 'easypaisa' then v_settings.easypaisa_details is null
    when 'jazzcash' then v_settings.jazzcash_details is null
    else true
  end) then
    raise exception 'PAYMENT_INVALID';
  end if;
  v_shipping := case
    when v_subtotal >= v_settings.free_shipping_threshold then 0
    else v_settings.shipping_fee
  end;

  if p_expected_total is distinct from v_subtotal - v_discount + v_shipping then
    raise exception 'PRICE_CHANGED';
  end if;

  if v_coupon is not null then
    update public.coupons set used_count = used_count + 1 where code = v_coupon ->> 'code';
  end if;

  insert into public.orders (
    idempotency_key, customer_name, phone, email, address, city, province, notes,
    subtotal, coupon_code, discount, shipping_fee, total, payment_method
  ) values (
    p_idempotency_key,
    trim(p_customer ->> 'name'),
    public.normalize_phone(p_customer ->> 'phone'),
    nullif(trim(p_customer ->> 'email'), ''),
    trim(p_customer ->> 'address'),
    trim(p_customer ->> 'city'),
    trim(p_customer ->> 'province'),
    nullif(trim(p_customer ->> 'notes'), ''),
    v_subtotal, v_coupon ->> 'code', v_discount, v_shipping, v_subtotal - v_discount + v_shipping, v_payment
  ) returning * into v_order;

  with wanted as (
    select x."variantId" as id, sum(x.quantity)::integer as quantity
    from jsonb_to_recordset(p_items) as x("variantId" uuid, quantity integer)
    group by x."variantId"
  ),
  taken as (
    update public.product_variants v
       set stock = v.stock - w.quantity
      from wanted w
     where v.id = w.id
    returning v.id, v.product_id, v.options, v.price, w.quantity
  )
  insert into public.order_items (
    order_id, product_id, variant_id, product_name, options, image_url, unit_price, quantity
  )
  select v_order.id, p.id, t.id, p.name, t.options,
         (select i.url from public.product_images i
           where i.product_id = p.id order by i.sort_order, i.id limit 1),
         coalesce(t.price, p.price), t.quantity
    from taken t join public.products p on p.id = t.product_id;

  return jsonb_build_object('orderNumber', v_order.order_number, 'accessToken', v_order.access_token);
end;
$$;

-- The secret from the order link proves that the caller is the customer. Once
-- the shop has confirmed or been paid, the customer has to ask.
create function public.cancel_order(p_token uuid)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_order public.orders;
begin
  select * into v_order from public.orders where access_token = p_token for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  if v_order.status = 'cancelled' then return; end if;
  if v_order.status <> 'pending' or v_order.payment_status = 'paid' then
    raise exception 'ORDER_ALREADY_CONFIRMED';
  end if;
  update public.orders set cancelled_by = 'customer' where id = v_order.id;
  -- Puts the stock and the discount code back.
  perform public.admin_set_order_status(v_order.id, 'cancelled');
end;
$$;

-- ------------------------------------------------------- lists for the shop

-- New orders: 'best-selling' (last 90 days) and 'top-rated'. It reads the sales
-- figures, which visitors may not see, so it runs with the owner's rights. It
-- only ever returns active products.
create or replace function public.get_products(
  p_category text    default null,
  p_search   text    default null,
  p_min      integer default null,
  p_max      integer default null,
  p_in_stock boolean default false,
  p_on_sale  boolean default false,
  p_featured boolean default false,
  p_slugs    text[]  default null,
  p_exclude  text    default null,
  p_sort     text    default 'newest',
  p_limit    integer default 24,
  p_offset   integer default 0
)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_query  tsquery;
  v_result jsonb;
begin
  if nullif(trim(p_search), '') is not null then
    -- "red shoe" becomes red:* & shoe:* so partial words match while typing.
    select to_tsquery('english', string_agg(word || ':*', ' & '))
      into v_query
      from regexp_split_to_table(lower(left(p_search, 100)), '[^[:alnum:]]+') as word
     where word <> '';
    if v_query is null or numnode(v_query) = 0 then
      return jsonb_build_object('items', '[]'::jsonb, 'total', 0);
    end if;
  end if;

  with recursive cats as (
    select id from public.categories where slug = p_category and is_active
    union
    select c.id from public.categories c join cats on c.parent_id = cats.id where c.is_active
  ),
  -- Only worked out when the list is sorted by it.
  sales as (
    select i.product_id, sum(i.quantity) as sold
    from public.order_items i join public.orders o on o.id = i.order_id
    where p_sort = 'best-selling' and o.status <> 'cancelled' and o.created_at > now() - interval '90 days'
    group by i.product_id
  ),
  -- Three average reviews are mixed in, so a single 5 does not beat many 4.8s.
  scores as (
    select r.product_id, (sum(r.rating) + 3 * 3.5) / (count(*) + 3) as score
    from public.reviews r
    where p_sort = 'top-rated' and r.is_approved
    group by r.product_id
  ),
  matched as (
    select p.*, s.sold, c.score,
           case when v_query is null then 0 else ts_rank(p.search_vector, v_query) end as rank
    from public.products p
    left join sales s on s.product_id = p.id
    left join scores c on c.product_id = p.id
    where p.is_active
      and (p_category is null or p.category_id in (select id from cats))
      and (v_query is null or p.search_vector @@ v_query)
      and (p_min is null or p.price >= p_min)
      and (p_max is null or p.price <= p_max)
      and (not p_on_sale or p.compare_at_price is not null)
      and (not p_featured or p.is_featured)
      and (p_slugs is null or p.slug = any (p_slugs))
      and (p_exclude is null or p.slug <> p_exclude)
      and (not p_in_stock or exists (
        select 1 from public.product_variants v where v.product_id = p.id and v.stock > 0
      ))
  ),
  page as (
    select m.id, row_number() over (
      order by
        case when p_sort = 'price-asc'  then m.price end asc,
        case when p_sort = 'price-desc' then m.price end desc,
        case when p_sort = 'relevance'  then m.rank end desc,
        case when p_sort = 'best-selling' then m.sold end desc nulls last,
        case when p_sort = 'top-rated' then m.score end desc nulls last,
        m.created_at desc, m.id
    ) as position
    from matched m
    order by position
    limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0)
  )
  select jsonb_build_object(
    'items', coalesce((
      select jsonb_agg(public.product_card(p) order by page.position)
      from page join public.products p on p.id = page.id
    ), '[]'),
    'total', (select count(*) from matched)
  ) into v_result;

  return v_result;
end;
$$;

create function public.get_best_sellers(p_limit integer default 12)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(public.product_card(p) order by s.sold desc, p.created_at desc), '[]')
  from (
    select i.product_id, sum(i.quantity) as sold
    from public.order_items i
    join public.orders o on o.id = i.order_id
    join public.products a on a.id = i.product_id
    where o.status <> 'cancelled' and o.created_at > now() - interval '90 days' and a.is_active
      and exists (select 1 from public.product_variants v where v.product_id = a.id and v.stock > 0)
    group by i.product_id
    order by sum(i.quantity) desc, i.product_id
    limit least(greatest(p_limit, 1), 50)
  ) s
  join public.products p on p.id = s.product_id;
$$;

create function public.get_latest_reviews(p_limit integer default 9)
returns jsonb
language sql stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id, 'name', r.name, 'rating', r.rating, 'comment', r.comment,
    'verified', r.is_verified, 'reply', r.reply, 'createdAt', r.created_at,
    'product', jsonb_build_object('name', r.product_name, 'slug', r.slug, 'image', (
      select i.url from public.product_images i where i.product_id = r.product_id order by i.sort_order, i.id limit 1
    ))
  ) order by r.created_at desc), '[]')
  from (
    select r.*, p.name as product_name, p.slug
    from public.reviews r join public.products p on p.id = r.product_id
    where r.is_approved and p.is_active
    order by r.created_at desc limit least(greatest(p_limit, 1), 30)
  ) r;
$$;

-- ----------------------------------------------------------- back in stock

create table public.stock_requests (
  id           uuid primary key default gen_random_uuid(),
  product_id   uuid not null references public.products (id) on delete cascade,
  variant_id   uuid not null references public.product_variants (id) on delete cascade,
  phone        text not null check (phone ~ '^03[0-9]{9}$'),
  is_done      boolean not null default false,
  created_at   timestamptz not null default now()
);
-- Asking twice is the same as asking once.
create unique index stock_requests_open_idx on public.stock_requests (variant_id, phone) where not is_done;
create index stock_requests_product_idx on public.stock_requests (product_id);
alter table public.stock_requests enable row level security;
revoke all on public.stock_requests from anon, authenticated;
grant all on public.stock_requests to service_role;

create function public.request_stock(p_variant_id uuid, p_phone text)
returns void
language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.stock_requests (product_id, variant_id, phone)
  select p.id, v.id, public.normalize_phone(p_phone)
  from public.product_variants v join public.products p on p.id = v.product_id
  where v.id = p_variant_id and p.is_active
  on conflict do nothing;
end;
$$;

-- Those that can be answered now come first.
create function public.admin_stock_requests(p_search text default null, p_limit integer default 25, p_offset integer default 0)
returns jsonb
language sql stable
set search_path = ''
as $$
  with matched as (
    select r.id, r.phone, r.is_done, r.created_at, r.product_id, p.name as product_name, p.slug, v.options, v.stock,
           (select i.url from public.product_images i where i.product_id = p.id order by i.sort_order, i.id limit 1) as image
    from public.stock_requests r
    join public.products p on p.id = r.product_id
    join public.product_variants v on v.id = r.variant_id
    where nullif(trim(p_search), '') is null
       or strpos(lower(p.name || ' ' || r.phone), lower(trim(p_search))) > 0
  )
  select jsonb_build_object(
    'items', coalesce((select jsonb_agg(to_jsonb(m) order by m.is_done, m.stock = 0, m.created_at desc, m.id) from (
      select * from matched order by is_done, stock = 0, created_at desc, id
      limit least(greatest(p_limit, 1), 5000) offset greatest(p_offset, 0)
    ) m), '[]'),
    'total', (select count(*) from matched)
  );
$$;

-- ------------------------------------------------------------ live updates

-- Open pages also refresh when something sells out or comes back.
create trigger bump_version_stock after update of stock on public.product_variants
  for each row when ((old.stock > 0) is distinct from (new.stock > 0))
  execute function public.bump_catalog_version();

-- Adds to or takes from the stock and returns the new number. Open pages see it.
create or replace function public.admin_adjust_stock(p_variant_id uuid, p_change integer)
returns integer
language sql
set search_path = ''
as $$
  update public.catalog_version set version = version + 1 where id = 1;
  update public.product_variants set stock = greatest(0, stock + p_change)
  where id = p_variant_id returning stock;
$$;

-- Any change in this answer makes the open admin panel refresh its lists.
create or replace function public.admin_pulse()
returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_build_object(
    'pendingOrders', (select count(*) from public.orders where status = 'pending'),
    'unreadMessages', (select count(*) from public.contact_messages where not is_read),
    'pendingReviews', (select count(*) from public.reviews where not is_approved),
    -- Customers waiting for something that is back.
    'stockRequests', (
      select count(*) from public.stock_requests r join public.product_variants v on v.id = r.variant_id
      where not r.is_done and v.stock > 0
    ),
    'latestOrder', (
      select jsonb_build_object('id', id, 'number', order_number, 'name', customer_name, 'total', total)
      from public.orders order by created_at desc limit 1
    ),
    'latestCancelled', (
      select jsonb_build_object('id', id, 'number', order_number, 'name', customer_name)
      from public.orders where status = 'cancelled' and cancelled_by = 'customer' order by updated_at desc limit 1
    ),
    'ordersChanged', (select max(updated_at) from public.orders),
    'requestsChanged', (select max(created_at) from public.stock_requests),
    'subscribers', (select count(*) from public.subscribers),
    'catalog', (select version from public.catalog_version where id = 1)
  );
$$;

-- ------------------------------------------------------------- admin panel

create or replace function public.admin_check_table(p_table text)
returns void
language plpgsql immutable
set search_path = ''
as $$
begin
  if p_table is null or p_table not in
    ('categories', 'coupons', 'popups', 'banners', 'reviews', 'contact_messages', 'subscribers', 'stock_requests')
  then
    raise exception 'UNKNOWN_TABLE';
  end if;
end;
$$;

-- The list, now with payment and courier.
create or replace function public.admin_orders(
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
    select o.id, o.order_number, o.customer_name, o.phone, o.city, o.total, o.status, o.channel,
           o.payment_method, o.payment_status, o.courier, o.tracking_number, o.created_at,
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

create or replace function public.admin_order(p_id uuid)
returns jsonb
language sql stable
set search_path = ''
as $$
  select to_jsonb(o) - 'access_token' - 'idempotency_key' || jsonb_build_object(
    'items', coalesce((
      select jsonb_agg(to_jsonb(i) order by i.product_name, i.id) from public.order_items i where i.order_id = o.id
    ), '[]'),
    'history', public.order_history(o.id),
    'previous_orders', (select count(*) from public.orders x where x.phone = o.phone and x.id <> o.id)
  )
  from public.orders o where o.id = p_id;
$$;

create or replace function public.admin_update_order(p_id uuid, p_data jsonb)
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
    admin_note = nullif(trim(p_data ->> 'admin_note'), ''),
    courier = nullif(trim(p_data ->> 'courier'), ''),
    tracking_number = nullif(trim(p_data ->> 'tracking_number'), ''),
    tracking_url = nullif(trim(p_data ->> 'tracking_url'), '')
  where id = p_id;
$$;

create function public.admin_set_payment(p_id uuid, p_status text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  update public.orders set payment_status = p_status where id = p_id;
  if not found then raise exception 'NOT_FOUND'; end if;
end;
$$;

-- Finds what a customer on the phone asks for.
create function public.admin_find_variants(p_search text, p_limit integer default 12)
returns jsonb
language sql stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(to_jsonb(m) order by m.name, m.sort_order, m.id), '[]') from (
    select v.id, p.name, v.sku, v.options, coalesce(v.price, p.price) as price, v.stock, v.sort_order,
           (select i.url from public.product_images i where i.product_id = p.id order by i.sort_order, i.id limit 1) as image
    from public.product_variants v join public.products p on p.id = v.product_id
    where p.is_active and v.stock > 0
      and strpos(lower(p.name || ' ' || coalesce(v.sku, '')), lower(trim(p_search))) > 0
    order by p.name, v.sort_order, v.id
    limit least(greatest(p_limit, 1), 50)
  ) m;
$$;

-- An order taken by phone or WhatsApp. It goes through place_order, so stock,
-- delivery fee and discount codes work like on the website.
create function public.admin_create_order(p_key uuid, p_customer jsonb, p_items jsonb, p_channel text, p_coupon text default null)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_subtotal bigint;
  v_shipping integer;
  v_discount integer := 0;
  v_placed   jsonb;
  v_id       uuid;
begin
  select id into v_id from public.orders where idempotency_key = p_key;
  if found then return v_id; end if;

  select coalesce(sum(coalesce(v.price, p.price)::bigint * x.quantity), 0) into v_subtotal
  from jsonb_to_recordset(p_items) as x("variantId" uuid, quantity integer)
  join public.product_variants v on v.id = x."variantId"
  join public.products p on p.id = v.product_id;
  select case when v_subtotal >= free_shipping_threshold then 0 else shipping_fee end into v_shipping
  from public.store_settings where id = 1;
  if nullif(trim(p_coupon), '') is not null then
    v_discount := coalesce((public.check_coupon(p_coupon, v_subtotal::integer) ->> 'discount')::integer, 0);
  end if;

  v_placed := public.place_order(p_key, p_customer, p_items, (v_subtotal - v_discount + v_shipping)::integer, p_coupon);
  update public.orders set channel = p_channel
   where access_token = (v_placed ->> 'accessToken')::uuid returning id into v_id;
  return v_id;
end;
$$;

-- -------------------------------------------------------------- permissions
-- Supabase opens new functions to everyone, so close them first, then open
-- the few that visitors need.

revoke execute on function
  public.order_changing(), public.order_changed(), public.order_history(uuid),
  public.cancel_order(uuid), public.get_best_sellers(integer), public.get_latest_reviews(integer),
  public.request_stock(uuid, text), public.admin_stock_requests(text, integer, integer),
  public.admin_set_payment(uuid, text), public.admin_find_variants(text, integer),
  public.admin_create_order(uuid, jsonb, jsonb, text, text)
from public, anon, authenticated;

grant execute on function
  public.cancel_order(uuid), public.get_best_sellers(integer), public.get_latest_reviews(integer),
  public.request_stock(uuid, text)
to anon, authenticated;

grant execute on all functions in schema public to service_role;

commit;

-- The Supabase API learns about the new functions at once.
notify pgrst, 'reload schema';
