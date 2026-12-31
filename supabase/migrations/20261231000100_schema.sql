-- K&K Traders: 1 of 9 - tables, constraints and indexes.
-- Run the files in this folder in order, or all at once with supabase/setup.sql.

begin;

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

commit;
