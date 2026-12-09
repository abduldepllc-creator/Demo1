-- =============================================================================
-- 002 · Tables
--
-- Tenant isolation rules used throughout:
--   * Every tenant-owned table has   shop_id uuid not null.
--   * Every table has  unique (shop_id, id)  and child tables reference their
--     parent with a COMPOSITE foreign key (shop_id, parent_id). This makes it
--     impossible at the database level to link rows from two different shops
--     (e.g. a sale in Shop A pointing at a product of Shop B).
--   * Money: numeric(12,2). Quantities: numeric(12,3) so items sold by weight
--     (kg, litre) work as well as pieces.
--   * Cost prices are deliberately NOT on "products" / "sale_items". They live
--     in "product_costs" / "sale_item_costs", which only Shop Admins can read.
--     This lets cashiers read products and receipts directly while never seeing
--     cost or profit.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Platform level (managed by the Super Admin)
-- ---------------------------------------------------------------------------
create table public.plans (
  id             uuid primary key default gen_random_uuid(),
  name           text not null unique,
  description    text,
  price_monthly  numeric(12,2) not null default 0 check (price_monthly >= 0),
  max_cashiers   integer check (max_cashiers is null or max_cashiers >= 0),   -- null = unlimited
  max_products   integer check (max_products is null or max_products >= 0),   -- null = unlimited
  is_active      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
comment on table public.plans is 'Subscription plans offered by the platform.';

create table public.shops (
  id                    uuid primary key default gen_random_uuid(),
  name                  text not null check (length(trim(name)) > 0),
  slug                  text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  status                public.shop_status not null default 'active',
  email                 text,
  phone                 text,
  address               text,
  currency              char(3) not null default 'USD',
  tax_rate              numeric(5,2) not null default 0 check (tax_rate between 0 and 100),
  receipt_prefix        text not null default 'INV' check (receipt_prefix ~ '^[A-Z0-9]{1,10}$'),
  receipt_footer        text,
  next_receipt_number   bigint not null default 1 check (next_receipt_number > 0),
  allow_negative_stock  boolean not null default false,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
comment on table public.shops is 'Tenants. Each shop''s data is isolated by shop_id + RLS.';

create table public.subscriptions (
  id                    uuid primary key default gen_random_uuid(),
  shop_id               uuid not null unique references public.shops (id) on delete cascade,
  plan_id               uuid not null references public.plans (id),
  status                public.subscription_status not null default 'trialing',
  current_period_start  timestamptz not null default now(),
  current_period_end    timestamptz not null,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  check (current_period_end > current_period_start)
);
comment on table public.subscriptions is 'One subscription per shop.';

-- One row per auth user. Created automatically from auth.users (migration 003).
create table public.profiles (
  id                    uuid primary key references auth.users (id) on delete cascade,
  shop_id               uuid references public.shops (id) on delete cascade,
  role                  public.app_role not null,
  email                 text not null,
  full_name             text not null default '',
  phone                 text,
  is_active             boolean not null default true,
  -- Highest discount a cashier may give on a line, as % of the line price.
  max_discount_percent  numeric(5,2) not null default 0 check (max_discount_percent between 0 and 100),
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  unique (shop_id, id),
  -- Super Admins belong to no shop; everyone else belongs to exactly one.
  constraint profiles_role_shop_check check (
    (role = 'super_admin' and shop_id is null) or
    (role <> 'super_admin' and shop_id is not null)
  )
);
create index profiles_shop_id_idx on public.profiles (shop_id);

-- ---------------------------------------------------------------------------
-- Catalogue
-- ---------------------------------------------------------------------------
create table public.categories (
  id           uuid primary key default gen_random_uuid(),
  shop_id      uuid not null references public.shops (id) on delete cascade,
  name         text not null check (length(trim(name)) > 0),
  description  text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (shop_id, id),
  unique (shop_id, name)
);

create table public.products (
  id                   uuid primary key default gen_random_uuid(),
  shop_id              uuid not null references public.shops (id) on delete cascade,
  category_id          uuid,
  name                 text not null check (length(trim(name)) > 0),
  sku                  text,
  barcode              text,
  description          text,
  unit                 text not null default 'pcs',
  sell_price           numeric(12,2) not null check (sell_price >= 0),
  tax_rate             numeric(5,2) check (tax_rate between 0 and 100),  -- null = use shop tax_rate
  -- Changed only through inventory_movements (trigger in migration 003).
  stock_quantity       numeric(12,3) not null default 0,
  low_stock_threshold  numeric(12,3) not null default 0 check (low_stock_threshold >= 0),
  track_stock          boolean not null default true,
  image_url            text,
  is_active            boolean not null default true,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (shop_id, id),
  unique (shop_id, sku),
  unique (shop_id, barcode),
  foreign key (shop_id, category_id)
    references public.categories (shop_id, id) on delete set null (category_id)
);
create index products_category_idx on public.products (shop_id, category_id);
create index products_name_idx on public.products (shop_id, lower(name));

-- Shop Admin only. Separate table so cashiers can never read cost prices.
create table public.product_costs (
  product_id   uuid primary key,
  shop_id      uuid not null,
  cost_price   numeric(12,2) not null default 0 check (cost_price >= 0),
  updated_at   timestamptz not null default now(),
  foreign key (shop_id, product_id)
    references public.products (shop_id, id) on delete cascade
);
create index product_costs_shop_idx on public.product_costs (shop_id);

-- ---------------------------------------------------------------------------
-- Customers
-- ---------------------------------------------------------------------------
create table public.customers (
  id          uuid primary key default gen_random_uuid(),
  shop_id     uuid not null references public.shops (id) on delete cascade,
  name        text not null check (length(trim(name)) > 0),
  phone       text,
  email       text,
  notes       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (shop_id, id),
  unique (shop_id, phone)
);

-- ---------------------------------------------------------------------------
-- Shifts (cash drawer sessions)
-- ---------------------------------------------------------------------------
create table public.shifts (
  id             uuid primary key default gen_random_uuid(),
  shop_id        uuid not null references public.shops (id) on delete cascade,
  cashier_id     uuid,
  status         public.shift_status not null default 'open',
  opening_cash   numeric(12,2) not null default 0 check (opening_cash >= 0),
  expected_cash  numeric(12,2),   -- opening cash + cash sales; set on close
  closing_cash   numeric(12,2) check (closing_cash >= 0),   -- counted by cashier
  notes          text,
  opened_at      timestamptz not null default now(),
  closed_at      timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  unique (shop_id, id),
  foreign key (shop_id, cashier_id)
    references public.profiles (shop_id, id) on delete set null (cashier_id),
  check ((status = 'open' and closed_at is null) or (status = 'closed' and closed_at is not null))
);
-- A cashier can have only one open shift at a time.
create unique index shifts_one_open_per_cashier on public.shifts (cashier_id) where status = 'open';

-- ---------------------------------------------------------------------------
-- Sales
-- ---------------------------------------------------------------------------
create table public.sales (
  id              uuid primary key default gen_random_uuid(),
  shop_id         uuid not null references public.shops (id) on delete cascade,
  receipt_number  text not null,
  cashier_id      uuid,
  shift_id        uuid,
  customer_id     uuid,
  status          public.sale_status not null default 'completed',
  payment_method  public.payment_method not null,
  subtotal        numeric(12,2) not null default 0 check (subtotal >= 0),        -- before discount & tax
  discount_total  numeric(12,2) not null default 0 check (discount_total >= 0),
  tax_total       numeric(12,2) not null default 0 check (tax_total >= 0),
  total           numeric(12,2) not null default 0 check (total >= 0),
  amount_paid     numeric(12,2) not null default 0 check (amount_paid >= 0),
  change_due      numeric(12,2) not null default 0 check (change_due >= 0),
  notes           text,
  voided_at       timestamptz,
  voided_by       uuid references public.profiles (id) on delete set null,
  void_reason     text,
  created_at      timestamptz not null default now(),
  unique (shop_id, id),
  unique (shop_id, receipt_number),
  foreign key (shop_id, cashier_id)
    references public.profiles (shop_id, id) on delete set null (cashier_id),
  foreign key (shop_id, shift_id)
    references public.shifts (shop_id, id) on delete set null (shift_id),
  foreign key (shop_id, customer_id)
    references public.customers (shop_id, id) on delete set null (customer_id)
);
create index sales_shop_created_idx on public.sales (shop_id, created_at desc);
create index sales_cashier_idx on public.sales (cashier_id);
create index sales_shift_idx on public.sales (shift_id);

create table public.sale_items (
  id               uuid primary key default gen_random_uuid(),
  sale_id          uuid not null,
  shop_id          uuid not null,
  product_id       uuid,
  product_name     text not null,   -- snapshot, survives product rename/delete
  unit_price       numeric(12,2) not null check (unit_price >= 0),
  quantity         numeric(12,3) not null check (quantity > 0),
  discount_amount  numeric(12,2) not null default 0 check (discount_amount >= 0),
  tax_rate         numeric(5,2) not null default 0,
  tax_amount       numeric(12,2) not null default 0 check (tax_amount >= 0),
  line_total       numeric(12,2) not null check (line_total >= 0),   -- after discount, incl. tax
  created_at       timestamptz not null default now(),
  unique (shop_id, id),
  foreign key (shop_id, sale_id)
    references public.sales (shop_id, id) on delete cascade,
  foreign key (shop_id, product_id)
    references public.products (shop_id, id) on delete set null (product_id)
);
create index sale_items_sale_idx on public.sale_items (sale_id);
create index sale_items_product_idx on public.sale_items (product_id);

-- Shop Admin only. Cost snapshot at the time of sale, for profit reports.
create table public.sale_item_costs (
  sale_item_id  uuid primary key,
  shop_id       uuid not null,
  unit_cost     numeric(12,2) not null default 0 check (unit_cost >= 0),
  foreign key (shop_id, sale_item_id)
    references public.sale_items (shop_id, id) on delete cascade
);
create index sale_item_costs_shop_idx on public.sale_item_costs (shop_id);

-- ---------------------------------------------------------------------------
-- Inventory audit trail
-- ---------------------------------------------------------------------------
create table public.inventory_movements (
  id               uuid primary key default gen_random_uuid(),
  shop_id          uuid not null,
  product_id       uuid not null,
  movement_type    public.inventory_movement_type not null,
  quantity_change  numeric(12,3) not null check (quantity_change <> 0),
  sale_id          uuid,
  note             text,
  created_by       uuid references public.profiles (id) on delete set null,
  created_at       timestamptz not null default now(),
  foreign key (shop_id, product_id)
    references public.products (shop_id, id) on delete cascade,
  foreign key (shop_id, sale_id)
    references public.sales (shop_id, id) on delete set null (sale_id),
  check (
    (movement_type = 'purchase'  and quantity_change > 0) or
    (movement_type = 'damage'    and quantity_change < 0) or
    (movement_type = 'sale'      and quantity_change < 0) or
    (movement_type = 'sale_void' and quantity_change > 0) or
    (movement_type = 'adjustment')
  )
);
create index inventory_movements_product_idx on public.inventory_movements (shop_id, product_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Activity / audit log
-- ---------------------------------------------------------------------------
create table public.activity_logs (
  id           uuid primary key default gen_random_uuid(),
  shop_id      uuid references public.shops (id) on delete cascade,   -- null = platform-level event
  actor_id     uuid references public.profiles (id) on delete set null,
  action       text not null,          -- e.g. 'product.created', 'shop.suspended'
  entity_type  text,
  entity_id    uuid,
  metadata     jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);
create index activity_logs_shop_created_idx on public.activity_logs (shop_id, created_at desc);

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------
create trigger set_updated_at before update on public.plans          for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.shops          for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.subscriptions  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.profiles       for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.categories     for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.products       for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.product_costs  for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.customers      for each row execute function public.set_updated_at();
create trigger set_updated_at before update on public.shifts         for each row execute function public.set_updated_at();
