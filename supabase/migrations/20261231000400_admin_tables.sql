-- K&K Traders: 4 of 8 - tables for the admin panel and the newer shop features.

begin;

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

commit;
