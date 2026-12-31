-- K&K Traders: the complete database in one file, for a new Supabase project.
-- Made from the files in supabase/migrations by "npm run db:bundle". Do not edit it.
--
-- Supabase > SQL Editor: paste everything and press Run. Then do the same with
-- supabase/seed.sql if you want the demo products.

begin;

do $$
begin
  if to_regclass('public.store_settings') is not null then
    raise exception 'This database is already set up. Run only the files in supabase/migrations that are new to it.';
  end if;
end;
$$;

-- ==================== 20261231000100_schema.sql

-- K&K Traders: 1 of 9 - tables, constraints and indexes.
-- Run the files in this folder in order, or all at once with supabase/setup.sql.


-- Keeps updated_at current on every edit, including edits made in the
-- Supabase Table Editor.
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- One row only. Everything the shop owner may want to change without a deploy.
create table public.store_settings (
  id                      smallint primary key default 1 check (id = 1),
  shipping_fee            integer not null default 250 check (shipping_fee >= 0),
  -- Orders at or above this subtotal ship free. NULL turns free delivery off.
  free_shipping_threshold integer check (free_shipping_threshold > 0),
  -- Contact details are hidden on the website while they are NULL.
  phone                   text,
  whatsapp                text check (whatsapp ~ '^[0-9]{10,15}$'),
  email                   text,
  address                 text,
  facebook_url            text,
  instagram_url           text,
  tiktok_url              text,
  updated_at              timestamptz not null default now()
);
comment on column public.store_settings.whatsapp is
  'International format, digits only, e.g. 923001234567';

-- A category with parent_id = NULL appears in the main navigation.
create table public.categories (
  id          uuid primary key default gen_random_uuid(),
  parent_id   uuid references public.categories (id) on delete restrict,
  name        text not null check (length(trim(name)) > 0),
  slug        text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text,
  image_url   text,
  sort_order  integer not null default 0,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  check (parent_id is distinct from id)
);
create index categories_parent_idx on public.categories (parent_id, sort_order);

-- Prices are whole Pakistani rupees.
create table public.products (
  id                uuid primary key default gen_random_uuid(),
  category_id       uuid not null references public.categories (id) on delete restrict,
  name              text not null check (length(trim(name)) > 0),
  slug              text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  short_description text,
  description       text,
  price             integer not null check (price > 0),
  -- The old, higher price. When set, the product is shown as on sale.
  compare_at_price  integer,
  -- Specification table on the product page: {"Material": "Cotton"}
  specs             jsonb not null default '{}' check (jsonb_typeof(specs) = 'object'),
  -- Extra words customers may search for.
  keywords          text not null default '',
  is_featured       boolean not null default false,
  is_active         boolean not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  search_vector     tsvector generated always as (
    setweight(to_tsvector('english', name), 'A') ||
    setweight(to_tsvector('english', keywords), 'B') ||
    setweight(to_tsvector('english', coalesce(short_description, '')), 'C')
  ) stored,
  check (compare_at_price is null or compare_at_price > price)
);
create index products_category_idx on public.products (category_id) where is_active;
create index products_created_idx on public.products (created_at desc, id) where is_active;
create index products_price_idx on public.products (price, id) where is_active;
create index products_featured_idx on public.products (created_at desc) where is_active and is_featured;
create index products_search_idx on public.products using gin (search_vector);

create table public.product_images (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  url        text not null,
  alt        text,
  sort_order integer not null default 0
);
create index product_images_product_idx on public.product_images (product_id, sort_order);

-- Every product has at least one variant, because stock is kept here.
-- A product without choices has a single variant with options = {}.
create table public.product_variants (
  id         uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  sku        text unique,
  -- {"Size": "M", "Color": "Blue"}. Use the same keys for all variants of a product.
  options    jsonb not null default '{}' check (jsonb_typeof(options) = 'object'),
  -- NULL means "same price as the product".
  price      integer check (price > 0),
  stock      integer not null default 0 check (stock >= 0),
  sort_order integer not null default 0,
  unique (product_id, options)
);

create sequence public.order_number_seq start 100001;

create table public.orders (
  id              uuid primary key default gen_random_uuid(),
  order_number    text not null unique default ('KK-' || nextval('public.order_number_seq')),
  -- Secret used in the confirmation page link.
  access_token    uuid not null unique default gen_random_uuid(),
  -- Sent by the checkout form so a double click cannot create two orders.
  idempotency_key uuid not null unique,
  status          text not null default 'pending'
                  check (status in ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
  payment_method  text not null default 'cod' check (payment_method in ('cod')),
  customer_name   text not null check (length(customer_name) between 2 and 100),
  -- Normalised to 03XXXXXXXXX.
  phone           text not null check (phone ~ '^03[0-9]{9}$'),
  email           text check (length(email) <= 200),
  address         text not null check (length(address) between 5 and 500),
  city            text not null check (length(city) between 2 and 100),
  province        text not null check (length(province) between 2 and 100),
  notes           text check (length(notes) <= 1000),
  subtotal        integer not null check (subtotal >= 0),
  shipping_fee    integer not null check (shipping_fee >= 0),
  total           integer not null check (total = subtotal + shipping_fee),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now()
);
create index orders_created_idx on public.orders (created_at desc);
create index orders_status_idx on public.orders (status, created_at desc);

-- Name, options and price are copied so old orders never change when a
-- product is edited or deleted.
create table public.order_items (
  id           uuid primary key default gen_random_uuid(),
  order_id     uuid not null references public.orders (id) on delete cascade,
  product_id   uuid references public.products (id) on delete set null,
  variant_id   uuid references public.product_variants (id) on delete set null,
  product_name text not null,
  options      jsonb not null default '{}',
  image_url    text,
  unit_price   integer not null check (unit_price > 0),
  quantity     integer not null check (quantity > 0)
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);
create index order_items_variant_idx on public.order_items (variant_id);

create table public.contact_messages (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (length(name) between 2 and 100),
  phone      text not null check (length(phone) between 7 and 20),
  email      text check (length(email) <= 200),
  message    text not null check (length(message) between 5 and 2000),
  is_read    boolean not null default false,
  created_at timestamptz not null default now()
);

create trigger set_updated_at before update on public.store_settings
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.categories
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.products
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.orders
  for each row execute function public.set_updated_at();

insert into public.store_settings (id, shipping_fee, free_shipping_threshold)
values (1, 250, 5000);

-- ==================== 20261231000200_security.sql

-- K&K Traders: 2 of 9 - who can read and write what.
--
-- Visitors can read the active catalogue. They have no direct access to orders
-- or messages: those go through the functions in the next migration, which
-- validate everything.


alter table public.store_settings   enable row level security;
alter table public.categories       enable row level security;
alter table public.products         enable row level security;
alter table public.product_images   enable row level security;
alter table public.product_variants enable row level security;
alter table public.orders           enable row level security;
alter table public.order_items      enable row level security;
alter table public.contact_messages enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

grant usage on schema public to anon, authenticated, service_role;
grant select on
  public.store_settings, public.categories, public.products,
  public.product_images, public.product_variants
to anon, authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

create policy "Anyone can read settings" on public.store_settings
  for select to anon, authenticated using (true);

create policy "Anyone can read active categories" on public.categories
  for select to anon, authenticated using (is_active);

create policy "Anyone can read active products" on public.products
  for select to anon, authenticated using (is_active);

create policy "Anyone can read images of active products" on public.product_images
  for select to anon, authenticated using (
    exists (select 1 from public.products p where p.id = product_id and p.is_active)
  );

create policy "Anyone can read variants of active products" on public.product_variants
  for select to anon, authenticated using (
    exists (select 1 from public.products p where p.id = product_id and p.is_active)
  );

-- ==================== 20261231000300_functions.sql

-- K&K Traders: 3 of 9 - the functions the website calls.
--
-- The website never queries tables directly. Each read or write is one function
-- here, so a page needs one database round trip and the rules live in one place.


-- ---------------------------------------------------------------- catalogue

-- The fields a product card needs.
create function public.product_card(p public.products)
returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id,
    'name', p.name,
    'slug', p.slug,
    'price', p.price,
    'compareAtPrice', p.compare_at_price,
    'shortDescription', p.short_description,
    'images', coalesce((
      select jsonb_agg(jsonb_build_object('url', i.url, 'alt', coalesce(i.alt, p.name)) order by i.sort_order, i.id)
      from (
        select * from public.product_images
        where product_id = p.id order by sort_order, id limit 2
      ) i
    ), '[]'),
    'inStock', exists (
      select 1 from public.product_variants v where v.product_id = p.id and v.stock > 0
    ),
    -- Set only when there is nothing to choose, so a card can add to the cart.
    'singleVariantId', (
      select case when count(*) = 1 then min(v.id::text) end
      from public.product_variants v where v.product_id = p.id
    )
  );
$$;

create function public.get_store_settings()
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
    'tiktokUrl', tiktok_url
  )
  from public.store_settings where id = 1;
$$;

-- All active categories as a flat list, parents before children.
-- productCount includes the products of sub-categories.
create function public.get_categories()
returns jsonb
language sql stable
set search_path = ''
as $$
  with recursive tree as (
    select id as root_id, id from public.categories where is_active
    union
    select t.root_id, c.id
    from tree t join public.categories c on c.parent_id = t.id
    where c.is_active
  ),
  counts as (
    select t.root_id, count(p.id) as total
    from tree t left join public.products p on p.category_id = t.id and p.is_active
    group by t.root_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id,
    'parentId', c.parent_id,
    'name', c.name,
    'slug', c.slug,
    'description', c.description,
    'imageUrl', c.image_url,
    'productCount', n.total
  ) order by c.parent_id nulls first, c.sort_order, c.name), '[]')
  from public.categories c join counts n on n.root_id = c.id
  where c.is_active;
$$;

-- Product listing: filters, search, sorting and paging in one call.
create function public.get_products(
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
language plpgsql stable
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
  matched as (
    select p.*, case when v_query is null then 0 else ts_rank(p.search_vector, v_query) end as rank
    from public.products p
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

-- Everything the product page shows, or NULL when the product does not exist.
create function public.get_product(p_slug text)
returns jsonb
language sql stable
set search_path = ''
as $$
  select public.product_card(p) || jsonb_build_object(
    'description', p.description,
    'specs', p.specs,
    'images', coalesce((
      select jsonb_agg(jsonb_build_object('url', i.url, 'alt', coalesce(i.alt, p.name)) order by i.sort_order, i.id)
      from public.product_images i where i.product_id = p.id
    ), '[]'),
    'variants', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', v.id,
        'sku', v.sku,
        'options', v.options,
        'price', coalesce(v.price, p.price),
        'stock', v.stock
      ) order by v.sort_order, v.id)
      from public.product_variants v where v.product_id = p.id
    ), '[]'),
    'category', (
      select jsonb_build_object('name', c.name, 'slug', c.slug)
      from public.categories c where c.id = p.category_id
    )
  )
  from public.products p
  where p.slug = p_slug and p.is_active;
$$;

-- Slugs for the sitemap and for pre-building product pages.
create function public.get_product_slugs(p_limit integer default 50000)
returns jsonb
language sql stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('slug', s.slug, 'updatedAt', s.updated_at)), '[]')
  from (
    select slug, updated_at from public.products
    where is_active order by is_featured desc, created_at desc limit p_limit
  ) s;
$$;

-- Current price and stock for the lines in a cart.
-- Variants that are no longer sold are simply missing from the result.
create function public.get_cart_variants(p_ids uuid[])
returns jsonb
language sql stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'variantId', v.id,
    'slug', p.slug,
    'name', p.name,
    'options', v.options,
    'price', coalesce(v.price, p.price),
    'stock', v.stock,
    'image', (
      select i.url from public.product_images i
      where i.product_id = p.id order by i.sort_order, i.id limit 1
    )
  )), '[]')
  from public.product_variants v
  join public.products p on p.id = v.product_id
  where v.id = any (p_ids[1:100]) and p.is_active;
$$;

-- ------------------------------------------------------------------- orders

-- Accepts 0300 1234567, +92 300 1234567 and 0092... and returns 03001234567.
create function public.normalize_phone(p_phone text)
returns text
language sql immutable
set search_path = ''
as $$
  select regexp_replace(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), '^(0092|92|0)?3', '03');
$$;

create function public.order_json(o public.orders)
returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_build_object(
    'orderNumber', o.order_number,
    'status', o.status,
    'paymentMethod', o.payment_method,
    'customerName', o.customer_name,
    'city', o.city,
    'subtotal', o.subtotal,
    'shippingFee', o.shipping_fee,
    'total', o.total,
    'createdAt', o.created_at,
    'items', (
      select jsonb_agg(jsonb_build_object(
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

-- Creates an order. Prices, delivery and totals are always calculated here;
-- the browser only says which variants and how many.
--
-- Problems the customer can fix are raised with these messages:
--   CART_EMPTY, ITEM_UNAVAILABLE, OUT_OF_STOCK, PRICE_CHANGED
create function public.place_order(
  p_idempotency_key uuid,
  p_customer        jsonb,   -- {name, phone, email, address, city, province, notes}
  p_items           jsonb,   -- [{variantId, quantity}]
  p_expected_total  integer  -- the total the customer saw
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

  select * into v_settings from public.store_settings where id = 1;
  v_shipping := case
    when v_subtotal >= v_settings.free_shipping_threshold then 0
    else v_settings.shipping_fee
  end;

  if p_expected_total is distinct from v_subtotal + v_shipping then
    raise exception 'PRICE_CHANGED';
  end if;

  insert into public.orders (
    idempotency_key, customer_name, phone, email, address, city, province, notes,
    subtotal, shipping_fee, total
  ) values (
    p_idempotency_key,
    trim(p_customer ->> 'name'),
    public.normalize_phone(p_customer ->> 'phone'),
    nullif(trim(p_customer ->> 'email'), ''),
    trim(p_customer ->> 'address'),
    trim(p_customer ->> 'city'),
    trim(p_customer ->> 'province'),
    nullif(trim(p_customer ->> 'notes'), ''),
    v_subtotal, v_shipping, v_subtotal + v_shipping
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

-- Confirmation page: needs the secret token from the link.
create function public.get_order(p_token uuid)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select public.order_json(o) from public.orders o where o.access_token = p_token;
$$;

-- Track-order page: needs the order number and the phone used for the order.
create function public.track_order(p_order_number text, p_phone text)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select public.order_json(o)
  from public.orders o
  where o.order_number = upper(trim(p_order_number))
    and o.phone = public.normalize_phone(p_phone);
$$;

create function public.send_contact_message(p_name text, p_phone text, p_email text, p_message text)
returns void
language sql security definer
set search_path = ''
as $$
  insert into public.contact_messages (name, phone, email, message)
  values (trim(p_name), trim(p_phone), nullif(trim(p_email), ''), trim(p_message));
$$;

-- -------------------------------------------------------------- permissions
-- Postgres lets everyone run new functions by default. Start from nothing and
-- open only what the website calls. The catalogue functions run with the
-- visitor's own rights, so product_card is needed too; order_json is not.

revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function
  public.product_card(public.products),
  public.get_store_settings(),
  public.get_categories(),
  public.get_products(text, text, integer, integer, boolean, boolean, boolean, text[], text, text, integer, integer),
  public.get_product(text),
  public.get_product_slugs(integer),
  public.get_cart_variants(uuid[]),
  public.place_order(uuid, jsonb, jsonb, integer),
  public.get_order(uuid),
  public.track_order(text, text),
  public.send_contact_message(text, text, text, text)
to anon, authenticated;

grant execute on all functions in schema public to service_role;

-- ==================== 20261231000400_admin_tables.sql

-- K&K Traders: 4 of 9 - tables for the admin panel and the newer shop features.


alter table public.store_settings
  add column announcements       text[]  not null default '{}',
  add column low_stock_threshold integer not null default 5 check (low_stock_threshold >= 0);

-- Discount codes. Visitors can only check a code, never list them.
create table public.coupons (
  id           uuid primary key default gen_random_uuid(),
  code         text not null unique check (code ~ '^[A-Z0-9]{3,20}$'),
  type         text not null default 'percent' check (type in ('percent', 'fixed')),
  value        integer not null check (value > 0),
  min_subtotal integer not null default 0 check (min_subtotal >= 0),
  -- The most a percentage code can take off. NULL means no limit.
  max_discount integer check (max_discount > 0),
  -- How many orders may use the code. NULL means no limit.
  usage_limit  integer check (usage_limit > 0),
  used_count   integer not null default 0 check (used_count >= 0),
  starts_at    timestamptz,
  ends_at      timestamptz,
  is_active    boolean not null default true,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  check (type <> 'percent' or value <= 100),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

create table public.popups (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (length(trim(name)) > 0),
  -- promo: text and button. coupon: also shows a code. newsletter: asks for an email.
  type          text not null default 'promo' check (type in ('promo', 'coupon', 'newsletter')),
  title         text not null check (length(trim(title)) > 0),
  body          text,
  image_url     text,
  coupon_code   text,
  cta_label     text,
  cta_href      text check (cta_href ~ '^(/|https://)'),
  position      text not null default 'center' check (position in ('center', 'corner', 'bar')),
  theme         text not null default 'navy' check (theme in ('navy', 'orange', 'light')),
  trigger       text not null default 'delay' check (trigger in ('delay', 'scroll', 'exit')),
  -- Seconds for "delay", percent of the page for "scroll".
  trigger_value integer not null default 3 check (trigger_value between 0 and 100),
  frequency     text not null default 'session' check (frequency in ('always', 'session', 'day', 'once')),
  pages         text not null default 'all' check (pages in ('all', 'home', 'products', 'cart')),
  starts_at     timestamptz,
  ends_at       timestamptz,
  sort_order    integer not null default 0,
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check (ends_at is null or starts_at is null or ends_at > starts_at)
);

-- Slides at the top of the home page.
create table public.banners (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (length(trim(title)) > 0),
  subtitle   text,
  image_url  text,
  cta_label  text,
  cta_href   text check (cta_href ~ '^(/|https://)'),
  theme      text not null default 'navy' check (theme in ('navy', 'orange', 'light')),
  sort_order integer not null default 0,
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.reviews (
  id          uuid primary key default gen_random_uuid(),
  product_id  uuid not null references public.products (id) on delete cascade,
  name        text not null check (length(name) between 2 and 60),
  rating      smallint not null check (rating between 1 and 5),
  comment     text not null check (length(comment) between 5 and 1000),
  -- True when the phone number given has a real order for this product.
  is_verified boolean not null default false,
  -- New reviews stay hidden until they are approved in the admin panel.
  is_approved boolean not null default false,
  reply       text check (length(reply) <= 1000),
  created_at  timestamptz not null default now()
);
create index reviews_product_idx on public.reviews (product_id, created_at desc) where is_approved;
create index reviews_pending_idx on public.reviews (created_at desc) where not is_approved;

create table public.subscribers (
  id         uuid primary key default gen_random_uuid(),
  email      text not null unique check (email = lower(email) and length(email) <= 200),
  created_at timestamptz not null default now()
);

-- Failed admin logins, used to slow down password guessing.
create table public.admin_login_failures (
  id bigint generated always as identity primary key,
  ip text not null,
  at timestamptz not null default now()
);
create index admin_login_failures_idx on public.admin_login_failures (ip, at);

alter table public.orders
  add column coupon_code text,
  add column discount    integer not null default 0 check (discount >= 0),
  add column admin_note  text check (length(admin_note) <= 2000);
alter table public.orders drop constraint orders_check;
alter table public.orders add constraint orders_total_check
  check (total = subtotal - discount + shipping_fee and discount <= subtotal);
create index orders_phone_idx on public.orders (phone, created_at desc);

-- A number that goes up with every catalogue change. Open web pages watch it
-- and refresh themselves when it moves.
create table public.catalog_version (
  id      smallint primary key default 1 check (id = 1),
  version bigint not null default 1
);
insert into public.catalog_version (id) values (1);

create function public.bump_catalog_version()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  update public.catalog_version set version = version + 1 where id = 1;
  return null;
end;
$$;

create trigger bump_version after insert or update or delete on public.categories
  for each statement execute function public.bump_catalog_version();
create trigger bump_version after insert or update or delete on public.products
  for each statement execute function public.bump_catalog_version();
create trigger bump_version after insert or update or delete on public.product_images
  for each statement execute function public.bump_catalog_version();
-- Not on stock, so a sale does not make every open page reload.
create trigger bump_version after insert or delete or update of options, price on public.product_variants
  for each statement execute function public.bump_catalog_version();
create trigger bump_version after update on public.store_settings
  for each statement execute function public.bump_catalog_version();
create trigger bump_version after insert or update or delete on public.banners
  for each statement execute function public.bump_catalog_version();
create trigger bump_version after insert or update or delete on public.popups
  for each statement execute function public.bump_catalog_version();
create trigger bump_version after update or delete on public.reviews
  for each statement execute function public.bump_catalog_version();

create trigger set_updated_at before update on public.coupons
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.popups
  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.banners
  for each row execute function public.set_updated_at();

-- A category cannot end up inside itself, which would hide it from the menu.
create function public.check_category_parent()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.parent_id is not null and exists (
    with recursive up as (
      select c.id, c.parent_id from public.categories c where c.id = new.parent_id
      union
      select c.id, c.parent_id from public.categories c join up on c.id = up.parent_id
    )
    select 1 from up where up.id = new.id
  ) then
    raise exception 'CATEGORY_LOOP';
  end if;
  return new;
end;
$$;
create trigger check_parent before insert or update of parent_id on public.categories
  for each row execute function public.check_category_parent();

alter table public.coupons              enable row level security;
alter table public.popups               enable row level security;
alter table public.banners              enable row level security;
alter table public.reviews              enable row level security;
alter table public.subscribers          enable row level security;
alter table public.admin_login_failures enable row level security;
alter table public.catalog_version      enable row level security;

revoke all on
  public.coupons, public.popups, public.banners, public.reviews,
  public.subscribers, public.admin_login_failures, public.catalog_version
from anon, authenticated;
grant select on public.popups, public.banners, public.reviews, public.catalog_version
  to anon, authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

create policy "Anyone can read running popups" on public.popups
  for select to anon, authenticated using (
    is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now())
  );
create policy "Anyone can read active banners" on public.banners
  for select to anon, authenticated using (is_active);
create policy "Anyone can read approved reviews" on public.reviews
  for select to anon, authenticated using (is_approved);
create policy "Anyone can read the version" on public.catalog_version
  for select to anon, authenticated using (true);

-- Photos uploaded in the admin panel. Everyone can view them; only the server
-- can add them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 5242880, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

-- ==================== 20261231000500_store_functions.sql

-- K&K Traders: 5 of 9 - functions for the newer shop features.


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
    'announcements', to_jsonb(announcements)
  )
  from public.store_settings where id = 1;
$$;

-- Adds the review score to every product card.
create or replace function public.product_card(p public.products)
returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id,
    'name', p.name,
    'slug', p.slug,
    'price', p.price,
    'compareAtPrice', p.compare_at_price,
    'shortDescription', p.short_description,
    'images', coalesce((
      select jsonb_agg(jsonb_build_object('url', i.url, 'alt', coalesce(i.alt, p.name)) order by i.sort_order, i.id)
      from (
        select * from public.product_images
        where product_id = p.id order by sort_order, id limit 2
      ) i
    ), '[]'),
    'inStock', exists (
      select 1 from public.product_variants v where v.product_id = p.id and v.stock > 0
    ),
    'singleVariantId', (
      select case when count(*) = 1 then min(v.id::text) end
      from public.product_variants v where v.product_id = p.id
    )
  ) || (
    select jsonb_build_object('rating', round(avg(r.rating), 1), 'reviewCount', count(*))
    from public.reviews r where r.product_id = p.id and r.is_approved
  );
$$;

create function public.get_reviews(p_slug text)
returns jsonb
language sql stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id, 'name', r.name, 'rating', r.rating, 'comment', r.comment,
    'verified', r.is_verified, 'reply', r.reply, 'createdAt', r.created_at
  ) order by r.created_at desc), '[]')
  from (
    select r.* from public.reviews r join public.products p on p.id = r.product_id
    where p.slug = p_slug and r.is_approved
    order by r.created_at desc limit 50
  ) r;
$$;

-- The phone number is only used to check for an order. It is not stored.
create function public.submit_review(p_slug text, p_name text, p_rating integer, p_comment text, p_phone text default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_product uuid;
begin
  select id into v_product from public.products where slug = p_slug and is_active;
  if v_product is null then raise exception 'ITEM_UNAVAILABLE'; end if;
  insert into public.reviews (product_id, name, rating, comment, is_verified)
  values (v_product, trim(p_name), p_rating, trim(p_comment), exists (
    select 1 from public.orders o join public.order_items i on i.order_id = o.id
    where i.product_id = v_product and o.status <> 'cancelled'
      and o.phone = public.normalize_phone(p_phone)
  ));
end;
$$;

create function public.get_banners()
returns jsonb
language sql stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', id, 'title', title, 'subtitle', subtitle, 'imageUrl', image_url,
    'ctaLabel', cta_label, 'ctaHref', cta_href, 'theme', theme
  ) order by sort_order, created_at), '[]')
  from public.banners where is_active;
$$;

create function public.get_popups()
returns jsonb
language sql stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', id, 'type', type, 'title', title, 'body', body, 'imageUrl', image_url,
    'couponCode', coupon_code, 'ctaLabel', cta_label, 'ctaHref', cta_href,
    'position', position, 'theme', theme, 'trigger', trigger, 'triggerValue', trigger_value,
    'frequency', frequency, 'pages', pages,
    -- An edited popup counts as new, so people who closed it see it again.
    'version', extract(epoch from updated_at)::bigint
  ) order by sort_order, created_at), '[]')
  from public.popups
  where is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now());
$$;

create function public.get_catalog_version()
returns bigint
language sql stable
set search_path = ''
as $$
  select version from public.catalog_version where id = 1;
$$;

create function public.subscribe(p_email text)
returns void
language sql security definer
set search_path = ''
as $$
  insert into public.subscribers (email) values (lower(trim(p_email))) on conflict do nothing;
$$;

-- What a code is worth for a cart: {ok, code, discount} or {ok: false, reason}.
create function public.check_coupon(p_code text, p_subtotal integer)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  c public.coupons;
begin
  select * into c from public.coupons where code = upper(trim(p_code)) and is_active;
  if not found or c.starts_at > now() then
    return jsonb_build_object('ok', false, 'reason', 'NOT_FOUND');
  elsif c.ends_at <= now() then
    return jsonb_build_object('ok', false, 'reason', 'EXPIRED');
  elsif c.used_count >= c.usage_limit then
    return jsonb_build_object('ok', false, 'reason', 'USED_UP');
  elsif p_subtotal < c.min_subtotal then
    return jsonb_build_object('ok', false, 'reason', 'MIN_SUBTOTAL', 'minSubtotal', c.min_subtotal);
  end if;
  return jsonb_build_object('ok', true, 'code', c.code, 'discount', least(
    p_subtotal,
    c.max_discount,
    case c.type when 'percent' then (p_subtotal::bigint * c.value / 100)::integer else c.value end
  ));
end;
$$;

create or replace function public.order_json(o public.orders)
returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_build_object(
    'orderNumber', o.order_number,
    'status', o.status,
    'paymentMethod', o.payment_method,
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

-- Same as before, plus discount codes. New problem: COUPON_INVALID.
drop function public.place_order(uuid, jsonb, jsonb, integer);
create function public.place_order(
  p_idempotency_key uuid,
  p_customer        jsonb,   -- {name, phone, email, address, city, province, notes}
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
    subtotal, coupon_code, discount, shipping_fee, total
  ) values (
    p_idempotency_key,
    trim(p_customer ->> 'name'),
    public.normalize_phone(p_customer ->> 'phone'),
    nullif(trim(p_customer ->> 'email'), ''),
    trim(p_customer ->> 'address'),
    trim(p_customer ->> 'city'),
    trim(p_customer ->> 'province'),
    nullif(trim(p_customer ->> 'notes'), ''),
    v_subtotal, v_coupon ->> 'code', v_discount, v_shipping, v_subtotal - v_discount + v_shipping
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

-- ==================== 20261231000600_admin_functions.sql

-- K&K Traders: 6 of 9 - functions for the admin panel, and all permissions.
--
-- Admin functions can only be called with the secret key, which stays on the
-- server. The website checks the admin login before every call.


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

-- ==================== 20261231000700_whatsapp_orders.sql

-- K&K Traders: 7 of 9 - orders sent through WhatsApp.
--
-- A customer can finish the checkout with "Order on WhatsApp". The order is
-- saved like any other, so stock and coupons stay correct, and is marked here
-- so the owner knows to expect a WhatsApp message.


alter table public.orders
  add column channel text not null default 'website' check (channel in ('website', 'whatsapp'));

comment on column public.orders.channel is
  'website, or whatsapp when the customer chose to send the order as a WhatsApp message.';

-- Called right after place_order. The secret from the order link proves that
-- the caller is the customer. Only a new order can be marked.
create function public.mark_whatsapp_order(p_token uuid)
returns void
language sql security definer
set search_path = ''
as $$
  update public.orders set channel = 'whatsapp'
   where access_token = p_token and status = 'pending' and created_at > now() - interval '1 day';
$$;

create or replace function public.get_order(p_token uuid)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select public.order_json(o) || jsonb_build_object('channel', o.channel)
  from public.orders o where o.access_token = p_token;
$$;

create or replace function public.track_order(p_order_number text, p_phone text)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select public.order_json(o) || jsonb_build_object('channel', o.channel)
  from public.orders o
  where o.order_number = upper(trim(p_order_number))
    and o.phone = public.normalize_phone(p_phone);
$$;

-- The list in the admin panel, now with the channel.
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
    select o.id, o.order_number, o.customer_name, o.phone, o.city, o.total, o.status, o.channel, o.created_at,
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

-- Supabase opens new functions to everyone, so close it first, then open it
-- to the visitors who need it.
revoke execute on function public.mark_whatsapp_order(uuid) from public, anon, authenticated;
grant execute on function public.mark_whatsapp_order(uuid) to anon, authenticated, service_role;


-- The Supabase API learns about the new functions at once.

-- ==================== 20261231000800_payments_tracking.sql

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


-- The Supabase API learns about the new functions at once.

-- ==================== 20261231000900_profit.sql

-- K&K Traders: 9 of 9 - cost prices and the profit report.
--
-- What the shop pays for its products is nobody else's business. Visitors may
-- read the products table, so costs are kept in tables of their own, which only
-- the admin panel can open.


create table public.product_costs (
  product_id uuid primary key references public.products (id) on delete cascade,
  cost       integer not null check (cost >= 0)
);
-- Only for variants that cost something else than the product.
create table public.variant_costs (
  variant_id uuid primary key references public.product_variants (id) on delete cascade,
  cost       integer not null check (cost >= 0)
);
alter table public.product_costs enable row level security;
alter table public.variant_costs enable row level security;
revoke all on public.product_costs, public.variant_costs from anon, authenticated;
grant all on public.product_costs, public.variant_costs to service_role;

alter table public.order_items
  -- The cost on the day of the sale. NULL while it is not known.
  add column unit_cost integer check (unit_cost >= 0);
alter table public.orders
  -- What the courier charged the shop. NULL counts as "the same as the
  -- customer's delivery fee".
  add column delivery_cost integer check (delivery_cost >= 0);

create function public.cost_of(p_product_id uuid, p_variant_id uuid)
returns integer
language sql stable
set search_path = ''
as $$
  select coalesce(
    (select cost from public.variant_costs where variant_id = p_variant_id),
    (select cost from public.product_costs where product_id = p_product_id)
  );
$$;

create function public.order_item_cost()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  new.unit_cost := public.cost_of(new.product_id, new.variant_id);
  return new;
end;
$$;
create trigger order_item_cost before insert on public.order_items
  for each row execute function public.order_item_cost();

-- Sales from before the cost was known take it now. Sales that already have a
-- cost keep it, so a new purchase price does not change old profits.
create function public.fill_unknown_costs(p_product_id uuid)
returns void
language sql
set search_path = ''
as $$
  update public.order_items set unit_cost = public.cost_of(product_id, variant_id)
  where product_id = p_product_id and unit_cost is null;
$$;

create function public.admin_set_cost(p_product_id uuid, p_cost integer)
returns void
language plpgsql
set search_path = ''
as $$
begin
  if p_cost is null then
    delete from public.product_costs where product_id = p_product_id;
  else
    insert into public.product_costs (product_id, cost) values (p_product_id, p_cost)
    on conflict (product_id) do update set cost = excluded.cost;
  end if;
  perform public.fill_unknown_costs(p_product_id);
end;
$$;

-- The product form also saves costs. Everything else stays as it was.
alter function public.admin_save_product(uuid, jsonb) rename to admin_store_product;
create function public.admin_save_product(p_id uuid, p_data jsonb)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid := public.admin_store_product(p_id, p_data);
begin
  if p_data ? 'cost' then
    delete from public.variant_costs
     where variant_id in (select id from public.product_variants where product_id = v_id);
    -- The options are unique within a product, so they also find new variants.
    insert into public.variant_costs (variant_id, cost)
    select v.id, (x ->> 'cost')::integer
    from jsonb_array_elements(p_data -> 'variants') x
    join public.product_variants v on v.product_id = v_id and v.options = coalesce(x -> 'options', '{}')
    where x ->> 'cost' is not null;
    perform public.admin_set_cost(v_id, (p_data ->> 'cost')::integer);
  end if;
  return v_id;
end;
$$;

alter function public.admin_product(uuid) rename to admin_read_product;
create function public.admin_product(p_id uuid)
returns jsonb
language sql stable
set search_path = ''
as $$
  select p.data || jsonb_build_object(
    'cost', (select cost from public.product_costs where product_id = p_id),
    'variants', (
      select coalesce(jsonb_agg(x.item || jsonb_build_object(
        'cost', (select cost from public.variant_costs where variant_id = (x.item ->> 'id')::uuid)
      ) order by x.n), '[]')
      from jsonb_array_elements(p.data -> 'variants') with ordinality as x(item, n)
    )
  )
  from (select public.admin_read_product(p_id) as data) p
  where p.data is not null;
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
    tracking_url = nullif(trim(p_data ->> 'tracking_url'), ''),
    delivery_cost = (p_data ->> 'delivery_cost')::integer
  where id = p_id;
$$;

-- Days are counted in Pakistani time, by the day of the order.
--
-- Profit = products sold - discount codes - what the products cost
--          + delivery fees - what the courier charged.
-- Pieces without a known cost are left out completely and reported apart.
-- A cancelled order counts only with what its courier still cost.
create function public.admin_profit(p_days integer default 30, p_delivered boolean default false)
returns jsonb
language sql stable
set search_path = ''
as $$
  with bounds as (
    select (now() at time zone 'Asia/Karachi')::date as today, least(greatest(p_days, 1), 365) as days
  ),
  chosen as (
    select o.id, o.status = 'cancelled' as cancelled, o.subtotal, o.discount, o.shipping_fee, o.delivery_cost,
           (o.created_at at time zone 'Asia/Karachi')::date as day
    from public.orders o, bounds b
    where o.created_at >= ((b.today - 2 * b.days + 1)::timestamp at time zone 'Asia/Karachi')
      and (o.status in ('delivered', 'cancelled') or not p_delivered)
  ),
  items as (
    select c.id as order_id, c.day, i.product_id, i.product_name, i.image_url, i.quantity,
           i.unit_price * i.quantity as sales,
           -- Every product carries its share of the discount code.
           c.discount::numeric * i.unit_price * i.quantity / c.subtotal as discount,
           i.unit_cost * i.quantity as cost
    from chosen c join public.order_items i on i.order_id = c.id
    where not c.cancelled
  ),
  -- One line for each part of the result, so days and totals always agree.
  parts as (
    select day, sales, discount, cost, 0 as delivery from items where cost is not null
    union all
    select day, 0, 0, 0,
           case when cancelled then 0 when delivery_cost is null then 0 else shipping_fee end - coalesce(delivery_cost, 0)
    from chosen where delivery_cost is not null
  ),
  period as (select p.* from parts p, bounds b where p.day > b.today - b.days),
  before as (select p.* from parts p, bounds b where p.day <= b.today - b.days),
  now_items as (select i.* from items i, bounds b where i.day > b.today - b.days)
  select jsonb_build_object(
    'sales', (select coalesce(sum(sales), 0) from period),
    'discounts', (select coalesce(round(sum(discount)), 0) from period),
    'cost', (select coalesce(sum(cost), 0) from period),
    'delivery', (select coalesce(sum(delivery), 0) from period),
    'profit', (select coalesce(round(sum(sales - discount - cost + delivery)), 0) from period),
    'previousProfit', (select coalesce(round(sum(sales - discount - cost + delivery)), 0) from before),
    'unknownPieces', (select coalesce(sum(quantity), 0) from now_items where cost is null),
    'unknownSales', (select coalesce(sum(sales), 0) from now_items where cost is null),
    'daily', (
      select jsonb_agg(jsonb_build_object('day', d.day, 'total', coalesce(t.total, 0), 'orders', coalesce(n.orders, 0)) order by d.day)
      from (select b.today - g as day from bounds b, generate_series(0, b.days - 1) g) d
      left join (select day, round(sum(sales - discount - cost + delivery)) as total from period group by day) t on t.day = d.day
      left join (select day, count(*) as orders from chosen where not cancelled group by day) n on n.day = d.day
    ),
    'products', (
      select coalesce(jsonb_agg(to_jsonb(t) order by t.profit desc, t.name), '[]') from (
        select product_id as id, max(product_name) as name, max(image_url) as image, sum(quantity) as quantity,
               round(sum(sales - discount)) as sales, sum(cost) as cost, round(sum(sales - discount - cost)) as profit
        from now_items where cost is not null
        group by product_id, case when product_id is null then product_name end
      ) t
    ),
    'missing', (
      with without as (
        select p.id, p.name, p.price,
               (select i.url from public.product_images i where i.product_id = p.id order by i.sort_order, i.id limit 1) as image,
               coalesce((select sum(n.quantity) from now_items n where n.product_id = p.id and n.cost is null), 0) as sold
        from public.products p
        where not exists (select 1 from public.product_costs c where c.product_id = p.id)
          and exists (
            select 1 from public.product_variants v where v.product_id = p.id
              and not exists (select 1 from public.variant_costs c where c.variant_id = v.id)
          )
      )
      select jsonb_build_object(
        'total', (select count(*) from without),
        'items', coalesce((select jsonb_agg(to_jsonb(w) order by w.sold desc, w.name, w.id)
                           from (select * from without order by sold desc, name, id limit 25) w), '[]')
      )
    )
  );
$$;

-- All of this is for the admin panel only.
revoke execute on function
  public.cost_of(uuid, uuid), public.order_item_cost(), public.fill_unknown_costs(uuid),
  public.admin_set_cost(uuid, integer), public.admin_save_product(uuid, jsonb), public.admin_product(uuid),
  public.admin_profit(integer, boolean)
from public, anon, authenticated;
grant execute on all functions in schema public to service_role;


-- The Supabase API learns about the new functions at once.

commit;

-- The Supabase API learns about the new functions at once.
notify pgrst, 'reload schema';
