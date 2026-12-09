-- =============================================================================
-- 005 · Business functions (called from the app with supabase.rpc(...))
--
-- These are SECURITY DEFINER: they run with the owner's rights so they can
-- write to tables that users cannot write to directly (sales, shifts,
-- sale_item_costs, stock). Each one therefore checks the caller's role and
-- shop itself before doing anything.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Internal: load the caller's profile, require an allowed role and an active shop.
-- ---------------------------------------------------------------------------
create or replace function public._require_shop_user(p_allowed_roles public.app_role[])
returns public.profiles
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles;
begin
  if auth.uid() is null then
    raise exception 'Not signed in' using errcode = '28000';
  end if;

  select * into v_profile
  from public.profiles
  where id = auth.uid() and is_active;

  if not found or not (v_profile.role = any (p_allowed_roles)) then
    raise exception 'You do not have permission to do this' using errcode = '42501';
  end if;

  if public.current_shop_id() is null then
    raise exception 'This shop is suspended' using errcode = '42501';
  end if;

  return v_profile;
end;
$$;

-- ---------------------------------------------------------------------------
-- open_shift: start a cash drawer session for the caller.
-- ---------------------------------------------------------------------------
create or replace function public.open_shift(p_opening_cash numeric default 0)
returns public.shifts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles := public._require_shop_user(array['shop_admin', 'cashier']::public.app_role[]);
  v_shift public.shifts;
begin
  if p_opening_cash is null or p_opening_cash < 0 then
    raise exception 'Opening cash cannot be negative' using errcode = '22023';
  end if;

  if exists (select 1 from public.shifts where cashier_id = v_profile.id and status = 'open') then
    raise exception 'You already have an open shift' using errcode = '23505';
  end if;

  insert into public.shifts (shop_id, cashier_id, opening_cash)
  values (v_profile.shop_id, v_profile.id, round(p_opening_cash, 2))
  returning * into v_shift;

  return v_shift;
end;
$$;

-- ---------------------------------------------------------------------------
-- close_shift: close the caller's open shift with the counted cash.
-- expected_cash = opening cash + completed cash sales in this shift.
-- ---------------------------------------------------------------------------
create or replace function public.close_shift(p_counted_cash numeric, p_notes text default null)
returns public.shifts
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles := public._require_shop_user(array['shop_admin', 'cashier']::public.app_role[]);
  v_shift public.shifts;
  v_cash_sales numeric(12,2);
begin
  if p_counted_cash is null or p_counted_cash < 0 then
    raise exception 'Counted cash cannot be negative' using errcode = '22023';
  end if;

  select * into v_shift
  from public.shifts
  where cashier_id = v_profile.id and status = 'open'
  for update;

  if not found then
    raise exception 'You have no open shift' using errcode = 'P0002';
  end if;

  select coalesce(sum(total), 0) into v_cash_sales
  from public.sales
  where shift_id = v_shift.id
    and status = 'completed'
    and payment_method = 'cash';

  update public.shifts
  set status        = 'closed',
      closed_at     = now(),
      closing_cash  = round(p_counted_cash, 2),
      expected_cash = opening_cash + v_cash_sales,
      notes         = coalesce(p_notes, notes)
  where id = v_shift.id
  returning * into v_shift;

  return v_shift;
end;
$$;

-- ---------------------------------------------------------------------------
-- create_sale
--
-- p_items: JSON array, e.g.
--   [{"product_id": "…", "quantity": 2, "discount_amount": 0.50}, …]
--
-- Prices and tax rates are read from the database. The client cannot set
-- them. Pricing is tax-exclusive:
--   line gross = sell_price × quantity
--   line tax   = (gross − discount) × tax_rate%
--   line total = gross − discount + tax
-- Cashiers must have an open shift and stay within max_discount_percent.
-- ---------------------------------------------------------------------------
create or replace function public.create_sale(
  p_items           jsonb,
  p_payment_method  public.payment_method,
  p_amount_paid     numeric,
  p_customer_id     uuid default null,
  p_notes           text default null
)
returns public.sales
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile        public.profiles := public._require_shop_user(array['shop_admin', 'cashier']::public.app_role[]);
  v_shop           public.shops;
  v_shift_id       uuid;
  v_sale           public.sales;
  v_item           record;
  v_product        public.products;
  v_sale_item_id   uuid;
  v_gross          numeric(12,2);
  v_discount       numeric(12,2);
  v_tax_rate       numeric(5,2);
  v_tax            numeric(12,2);
  v_subtotal       numeric(12,2) := 0;
  v_discount_total numeric(12,2) := 0;
  v_tax_total      numeric(12,2) := 0;
  v_total          numeric(12,2);
  v_receipt_no     bigint;
begin
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'A sale needs at least one item' using errcode = '22023';
  end if;

  if p_payment_method is null then
    raise exception 'Payment method is required' using errcode = '22023';
  end if;

  -- Lock the shop row: serialises receipt numbering for this shop.
  select * into v_shop from public.shops where id = v_profile.shop_id for update;

  select id into v_shift_id
  from public.shifts
  where cashier_id = v_profile.id and status = 'open';

  if v_shift_id is null and v_profile.role = 'cashier' then
    raise exception 'Open a shift before making sales' using errcode = '22023';
  end if;

  if p_customer_id is not null and not exists (
    select 1 from public.customers where id = p_customer_id and shop_id = v_shop.id
  ) then
    raise exception 'Customer not found' using errcode = 'P0002';
  end if;

  update public.shops
  set next_receipt_number = next_receipt_number + 1
  where id = v_shop.id
  returning next_receipt_number - 1 into v_receipt_no;

  insert into public.sales (
    shop_id, receipt_number, cashier_id, shift_id, customer_id, payment_method, notes
  )
  values (
    v_shop.id,
    v_shop.receipt_prefix || '-' || lpad(v_receipt_no::text, 6, '0'),
    v_profile.id, v_shift_id, p_customer_id, p_payment_method, p_notes
  )
  returning * into v_sale;

  -- Process items in product_id order so concurrent sales lock rows in the
  -- same order (avoids deadlocks).
  for v_item in
    select
      (e ->> 'product_id')::uuid                     as product_id,
      (e ->> 'quantity')::numeric                    as quantity,
      coalesce((e ->> 'discount_amount')::numeric, 0) as discount_amount
    from jsonb_array_elements(p_items) as e
    order by 1
  loop
    if v_item.product_id is null then
      raise exception 'Each item needs a product_id' using errcode = '22023';
    end if;
    if v_item.quantity is null or v_item.quantity <= 0 then
      raise exception 'Quantity must be greater than 0' using errcode = '22023';
    end if;
    if v_item.discount_amount < 0 then
      raise exception 'Discount cannot be negative' using errcode = '22023';
    end if;

    select * into v_product
    from public.products
    where id = v_item.product_id and shop_id = v_shop.id
    for update;

    if not found or not v_product.is_active then
      raise exception 'Product is not available: %', v_item.product_id using errcode = 'P0002';
    end if;

    if v_product.track_stock
       and not v_shop.allow_negative_stock
       and v_product.stock_quantity < v_item.quantity then
      raise exception 'Not enough stock for "%" (available: %)', v_product.name, v_product.stock_quantity
        using errcode = '22023';
    end if;

    v_gross    := round(v_product.sell_price * v_item.quantity, 2);
    v_discount := round(v_item.discount_amount, 2);

    if v_discount > v_gross then
      raise exception 'Discount on "%" is larger than its price', v_product.name using errcode = '22023';
    end if;

    if v_profile.role = 'cashier' and v_gross > 0
       and v_discount / v_gross * 100 > v_profile.max_discount_percent then
      raise exception 'Discount on "%" exceeds your limit of %%%', v_product.name, v_profile.max_discount_percent
        using errcode = '42501';
    end if;

    v_tax_rate := coalesce(v_product.tax_rate, v_shop.tax_rate);
    v_tax      := round((v_gross - v_discount) * v_tax_rate / 100, 2);

    insert into public.sale_items (
      sale_id, shop_id, product_id, product_name, unit_price, quantity,
      discount_amount, tax_rate, tax_amount, line_total
    )
    values (
      v_sale.id, v_shop.id, v_product.id, v_product.name, v_product.sell_price, v_item.quantity,
      v_discount, v_tax_rate, v_tax, v_gross - v_discount + v_tax
    )
    returning id into v_sale_item_id;

    insert into public.sale_item_costs (sale_item_id, shop_id, unit_cost)
    values (
      v_sale_item_id,
      v_shop.id,
      coalesce((select pc.cost_price from public.product_costs pc where pc.product_id = v_product.id), 0)
    );

    if v_product.track_stock then
      insert into public.inventory_movements (shop_id, product_id, movement_type, quantity_change, sale_id, created_by)
      values (v_shop.id, v_product.id, 'sale', -v_item.quantity, v_sale.id, v_profile.id);
    end if;

    v_subtotal       := v_subtotal + v_gross;
    v_discount_total := v_discount_total + v_discount;
    v_tax_total      := v_tax_total + v_tax;
  end loop;

  v_total := v_subtotal - v_discount_total + v_tax_total;

  if p_amount_paid is null or round(p_amount_paid, 2) < v_total then
    raise exception 'Amount paid (%) is less than the total (%)', coalesce(p_amount_paid, 0), v_total
      using errcode = '22023';
  end if;

  update public.sales
  set subtotal       = v_subtotal,
      discount_total = v_discount_total,
      tax_total      = v_tax_total,
      total          = v_total,
      amount_paid    = round(p_amount_paid, 2),
      change_due     = round(p_amount_paid, 2) - v_total
  where id = v_sale.id
  returning * into v_sale;

  return v_sale;
end;
$$;

-- ---------------------------------------------------------------------------
-- void_sale: Shop Admin cancels a completed sale and returns its stock.
-- ---------------------------------------------------------------------------
create or replace function public.void_sale(p_sale_id uuid, p_reason text)
returns public.sales
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_profile public.profiles := public._require_shop_user(array['shop_admin']::public.app_role[]);
  v_sale    public.sales;
begin
  if p_reason is null or length(trim(p_reason)) = 0 then
    raise exception 'A reason is required to void a sale' using errcode = '22023';
  end if;

  select * into v_sale
  from public.sales
  where id = p_sale_id and shop_id = v_profile.shop_id
  for update;

  if not found then
    raise exception 'Sale not found' using errcode = 'P0002';
  end if;
  if v_sale.status <> 'completed' then
    raise exception 'Only completed sales can be voided' using errcode = '22023';
  end if;

  -- Put stock back for every item that was deducted.
  insert into public.inventory_movements (shop_id, product_id, movement_type, quantity_change, sale_id, created_by, note)
  select si.shop_id, si.product_id, 'sale_void', si.quantity, si.sale_id, v_profile.id, p_reason
  from public.sale_items si
  join public.products p on p.id = si.product_id
  where si.sale_id = v_sale.id
    and p.track_stock;

  update public.sales
  set status      = 'voided',
      voided_at   = now(),
      voided_by   = v_profile.id,
      void_reason = p_reason
  where id = v_sale.id
  returning * into v_sale;

  return v_sale;
end;
$$;

-- ---------------------------------------------------------------------------
-- get_platform_stats: Super Admin overview, one row per shop.
-- Aggregates only; the Super Admin never reads individual sales/products.
-- ---------------------------------------------------------------------------
create or replace function public.get_platform_stats()
returns table (
  shop_id              uuid,
  shop_name            text,
  shop_status          public.shop_status,
  plan_name            text,
  subscription_status  public.subscription_status,
  current_period_end   timestamptz,
  staff_count          bigint,
  product_count        bigint,
  sales_count_30d      bigint,
  revenue_30d          numeric,
  last_sale_at         timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_super_admin() then
    raise exception 'Only the platform admin can view platform stats' using errcode = '42501';
  end if;

  return query
  select
    s.id,
    s.name,
    s.status,
    pl.name,
    sub.status,
    sub.current_period_end,
    (select count(*) from public.profiles pr where pr.shop_id = s.id),
    (select count(*) from public.products p  where p.shop_id = s.id),
    (select count(*) from public.sales sa
       where sa.shop_id = s.id and sa.status = 'completed' and sa.created_at >= now() - interval '30 days'),
    (select coalesce(sum(sa.total), 0) from public.sales sa
       where sa.shop_id = s.id and sa.status = 'completed' and sa.created_at >= now() - interval '30 days'),
    (select max(sa.created_at) from public.sales sa where sa.shop_id = s.id)
  from public.shops s
  left join public.subscriptions sub on sub.shop_id = s.id
  left join public.plans pl on pl.id = sub.plan_id
  order by s.name;
end;
$$;
