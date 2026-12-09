-- =============================================================================
-- 003 · Auth helper functions and triggers
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Helper functions used by RLS policies.
--
-- SECURITY DEFINER so they can read "profiles" without recursing into the
-- profiles RLS policies. They only ever look at the caller's own row
-- (auth.uid()), so they cannot leak other users' data.
--
-- In policies they are always wrapped as  (select public.fn())  so Postgres
-- evaluates them once per query instead of once per row.
-- ---------------------------------------------------------------------------

-- Role of the signed-in user, or null if signed out / deactivated.
create or replace function public.current_user_role()
returns public.app_role
language sql
stable
security definer
set search_path = ''
as $$
  select p.role
  from public.profiles p
  where p.id = auth.uid()
    and p.is_active;
$$;

-- Shop of the signed-in user, or null if: signed out, deactivated, Super Admin,
-- or the shop is suspended. Because every tenant policy compares against this
-- value, suspending a shop instantly cuts off all of its users at the DB level.
create or replace function public.current_shop_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select p.shop_id
  from public.profiles p
  join public.shops s on s.id = p.shop_id
  where p.id = auth.uid()
    and p.is_active
    and s.status = 'active';
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public.current_user_role() = 'super_admin', false);
$$;

-- True only for an active Shop Admin of an active shop.
create or replace function public.is_shop_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    public.current_user_role() = 'shop_admin' and public.current_shop_id() is not null,
    false
  );
$$;

-- ---------------------------------------------------------------------------
-- Create a profile whenever an auth user is created.
--
-- Role and shop are read from raw_APP_meta_data, which only the server
-- (service role / secret key) can set. Never from raw_USER_meta_data, which
-- users can write themselves; that would let anyone make themselves admin.
--
-- Users created without app_metadata.role get no profile, and therefore no
-- access to anything.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text := new.raw_app_meta_data ->> 'role';
begin
  if v_role is null then
    return new;
  end if;

  insert into public.profiles (id, shop_id, role, email, full_name, phone, max_discount_percent)
  values (
    new.id,
    nullif(new.raw_app_meta_data ->> 'shop_id', '')::uuid,
    v_role::public.app_role,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.raw_user_meta_data ->> 'phone',
    coalesce((new.raw_app_meta_data ->> 'max_discount_percent')::numeric, 0)
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep profiles.email in sync if a user's email changes.
create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = coalesce(new.email, '') where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();

-- ---------------------------------------------------------------------------
-- Guard triggers: block privilege escalation through direct API updates.
--
-- They only act when current_user = 'authenticated', i.e. a request coming
-- from the app with a user's token. Server code using the secret key
-- (service_role), migrations, and our SECURITY DEFINER functions run as other
-- roles and are allowed through.
--
-- These must stay SECURITY INVOKER (the default) for the current_user check
-- to work.
-- ---------------------------------------------------------------------------
create or replace function public.guard_profile_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user <> 'authenticated' or public.is_super_admin() then
    return new;
  end if;

  if new.role is distinct from old.role or new.shop_id is distinct from old.shop_id then
    raise exception 'Only the platform admin can change a user''s role or shop'
      using errcode = '42501';
  end if;

  if new.email is distinct from old.email then
    raise exception 'Email is changed through the authentication system'
      using errcode = '42501';
  end if;

  -- Nobody may change their own access level or discount limit.
  if new.id = auth.uid() and (
       new.is_active is distinct from old.is_active or
       new.max_discount_percent is distinct from old.max_discount_percent) then
    raise exception 'You cannot change your own access or discount limit'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger guard_profile_update
  before update on public.profiles
  for each row execute function public.guard_profile_update();

create or replace function public.guard_shop_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user <> 'authenticated' or public.is_super_admin() then
    return new;
  end if;

  if new.status is distinct from old.status
     or new.slug is distinct from old.slug
     or new.next_receipt_number is distinct from old.next_receipt_number then
    raise exception 'Shop status, slug and receipt counter are managed by the platform'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger guard_shop_update
  before update on public.shops
  for each row execute function public.guard_shop_update();

-- Stock may only change through inventory_movements, so every change is audited.
-- apply_inventory_movement() sets the flag below while it updates stock.
create or replace function public.guard_product_stock()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.stock_quantity is distinct from old.stock_quantity
     and coalesce(current_setting('app.applying_inventory_movement', true), '') <> 'on' then
    raise exception 'Change stock by recording an inventory movement, not by editing the product'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger guard_product_stock
  before update on public.products
  for each row execute function public.guard_product_stock();

-- New products must start at zero stock; opening stock is a 'purchase' movement.
create or replace function public.guard_product_initial_stock()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.stock_quantity <> 0 then
    raise exception 'New products start at 0 stock. Record a purchase movement to add stock'
      using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger guard_product_initial_stock
  before insert on public.products
  for each row execute function public.guard_product_initial_stock();

-- ---------------------------------------------------------------------------
-- Apply each inventory movement to products.stock_quantity.
-- ---------------------------------------------------------------------------
create or replace function public.apply_inventory_movement()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform set_config('app.applying_inventory_movement', 'on', true);

  update public.products
  set stock_quantity = stock_quantity + new.quantity_change
  where id = new.product_id
    and shop_id = new.shop_id;

  perform set_config('app.applying_inventory_movement', 'off', true);
  return new;
end;
$$;

create trigger apply_inventory_movement
  after insert on public.inventory_movements
  for each row execute function public.apply_inventory_movement();
