-- =============================================================================
-- 001 · Extensions, enum types and shared utility functions
-- =============================================================================

-- gen_random_uuid() is built in (PG13+). pgcrypto is only used by the seed file
-- to hash demo passwords. Supabase installs extensions in the "extensions" schema.
create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Enum types
-- ---------------------------------------------------------------------------
create type public.app_role as enum ('super_admin', 'shop_admin', 'cashier');

create type public.shop_status as enum ('active', 'suspended');

create type public.subscription_status as enum (
  'trialing', 'active', 'past_due', 'cancelled', 'expired'
);

create type public.payment_method as enum ('cash', 'card', 'mobile', 'other');

create type public.sale_status as enum ('completed', 'voided');

create type public.shift_status as enum ('open', 'closed');

-- purchase   : stock received from a supplier          (+)
-- adjustment : manual correction after a stock count   (+/-)
-- damage     : damaged / expired / lost stock          (-)
-- sale       : sold at the POS (written by create_sale) (-)
-- sale_void  : stock returned when a sale is voided    (+)
create type public.inventory_movement_type as enum (
  'purchase', 'adjustment', 'damage', 'sale', 'sale_void'
);

-- ---------------------------------------------------------------------------
-- Keeps "updated_at" columns current. Attached to tables in migration 002.
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;
