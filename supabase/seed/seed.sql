-- =============================================================================
-- Demo / development seed data
--
-- !! FOR DEVELOPMENT AND DEMOS ONLY. Do not run on a production project:  !!
-- !! it creates users with a known password.                              !!
--
-- Runs automatically after migrations on `supabase db reset` (local), or
-- manually with `npm run db:seed`, or pasted into the Supabase SQL Editor.
-- Must run on an EMPTY database (right after the migrations).
--
-- All demo users have the password:  Password123!
--
--   Role         Email                              Shop
--   super_admin  superadmin@example.com             —
--   shop_admin   owner.greenvalley@example.com      Green Valley Grocery
--   cashier      cashier1.greenvalley@example.com   Green Valley Grocery (max discount 10%)
--   cashier      cashier2.greenvalley@example.com   Green Valley Grocery (max discount 5%)
--   shop_admin   owner.citymobile@example.com       City Mobile Hub
--   cashier      cashier.citymobile@example.com     City Mobile Hub (max discount 10%)
--   shop_admin   owner.sunsetbakery@example.com     Sunset Bakery (SUSPENDED shop)
--
-- Fixed UUIDs are used so the app's mock data (src/lib/mock) matches this file.
-- =============================================================================

do $$
begin
  if exists (select 1 from public.plans) or exists (select 1 from public.shops) then
    raise exception 'Seed aborted: the database already has data. Seed only a freshly migrated database.';
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- Helper: create an auth user (+ email identity). The on_auth_user_created
-- trigger then creates the matching row in public.profiles from app_metadata.
-- pg_temp functions disappear when the session ends.
-- -----------------------------------------------------------------------------
create function pg_temp.seed_user(
  p_id uuid, p_email text, p_full_name text, p_role text, p_shop_id uuid, p_max_discount numeric default 0
) returns void
language plpgsql
as $$
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  ) values (
    '00000000-0000-0000-0000-000000000000', p_id, 'authenticated', 'authenticated', p_email,
    extensions.crypt('Password123!', extensions.gen_salt('bf')), now(),
    jsonb_build_object(
      'provider', 'email', 'providers', jsonb_build_array('email'),
      'role', p_role, 'shop_id', p_shop_id, 'max_discount_percent', p_max_discount
    ),
    jsonb_build_object('full_name', p_full_name),
    now(), now(), '', '', '', ''
  );

  insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  values (
    gen_random_uuid(), p_id, p_id::text,
    jsonb_build_object('sub', p_id::text, 'email', p_email, 'email_verified', true),
    'email', now(), now(), now()
  );
end;
$$;

-- Helper: act as a given user inside a transaction (what auth.uid() reads).
create function pg_temp.act_as(p_user_id uuid) returns void
language sql
as $$
  select set_config('request.jwt.claim.sub', p_user_id::text, true);
  select set_config('request.jwt.claims',
                    json_build_object('sub', p_user_id, 'role', 'authenticated')::text, true);
$$;

-- -----------------------------------------------------------------------------
-- Plans
-- -----------------------------------------------------------------------------
insert into public.plans (id, name, description, price_monthly, max_cashiers, max_products) values
  ('10000000-0000-4000-8000-000000000001', 'Starter',    'For small single-counter shops', 2999.00,    2,  200),
  ('10000000-0000-4000-8000-000000000002', 'Pro',        'For busy shops with a team',      7999.00,   10, 5000),
  ('10000000-0000-4000-8000-000000000003', 'Enterprise', 'Unlimited staff and products',    14999.00, null, null);

-- -----------------------------------------------------------------------------
-- Shops (tenants) + subscriptions
-- -----------------------------------------------------------------------------
insert into public.shops (id, name, slug, status, email, phone, address, currency, tax_rate, receipt_prefix, receipt_footer) values
  ('20000000-0000-4000-8000-000000000001', 'Green Valley Grocery', 'green-valley-grocery', 'active',
   'hello.greenvalley@example.com', '+92 42 3571 0101', '12 Main Boulevard, Gulberg III, Lahore', 'PKR', 18.00, 'GV',
   'Thank you for shopping local!'),
  ('20000000-0000-4000-8000-000000000002', 'City Mobile Hub', 'city-mobile-hub', 'active',
   'hello.citymobile@example.com', '+92 21 3256 0202', 'Shop 88, Saddar Electronics Market, Karachi', 'PKR', 18.00, 'CMH',
   'Devices carry a 12-month warranty. Keep this receipt.'),
  ('20000000-0000-4000-8000-000000000003', 'Sunset Bakery', 'sunset-bakery', 'suspended',
   'hello.sunsetbakery@example.com', '+92 51 2870 0303', '5 Jinnah Avenue, Blue Area, Islamabad', 'PKR', 18.00, 'SB',
   null);

insert into public.subscriptions (shop_id, plan_id, status, current_period_start, current_period_end) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 'active',
   date_trunc('month', now()), date_trunc('month', now()) + interval '1 month'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'trialing',
   now() - interval '3 days', now() + interval '11 days'),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000001', 'past_due',
   now() - interval '45 days', now() - interval '15 days');

-- -----------------------------------------------------------------------------
-- Users (profiles are created by the trigger)
-- -----------------------------------------------------------------------------
select pg_temp.seed_user('30000000-0000-4000-8000-000000000001', 'superadmin@example.com',           'Platform Owner', 'super_admin', null);
select pg_temp.seed_user('30000000-0000-4000-8000-000000000011', 'owner.greenvalley@example.com',    'Gina Valley',    'shop_admin', '20000000-0000-4000-8000-000000000001');
select pg_temp.seed_user('30000000-0000-4000-8000-000000000012', 'cashier1.greenvalley@example.com', 'Sam Taylor',     'cashier',    '20000000-0000-4000-8000-000000000001', 10);
select pg_temp.seed_user('30000000-0000-4000-8000-000000000013', 'cashier2.greenvalley@example.com', 'Priya Shah',     'cashier',    '20000000-0000-4000-8000-000000000001', 5);
select pg_temp.seed_user('30000000-0000-4000-8000-000000000021', 'owner.citymobile@example.com',     'Omar Hassan',    'shop_admin', '20000000-0000-4000-8000-000000000002');
select pg_temp.seed_user('30000000-0000-4000-8000-000000000022', 'cashier.citymobile@example.com',   'Lee Wong',       'cashier',    '20000000-0000-4000-8000-000000000002', 10);
select pg_temp.seed_user('30000000-0000-4000-8000-000000000031', 'owner.sunsetbakery@example.com',   'Bella Stone',    'shop_admin', '20000000-0000-4000-8000-000000000003');

-- -----------------------------------------------------------------------------
-- Categories
-- -----------------------------------------------------------------------------
insert into public.categories (id, shop_id, name) values
  ('40000000-0000-4000-8000-000000000101', '20000000-0000-4000-8000-000000000001', 'Fruits & Vegetables'),
  ('40000000-0000-4000-8000-000000000102', '20000000-0000-4000-8000-000000000001', 'Dairy'),
  ('40000000-0000-4000-8000-000000000103', '20000000-0000-4000-8000-000000000001', 'Bakery'),
  ('40000000-0000-4000-8000-000000000104', '20000000-0000-4000-8000-000000000001', 'Beverages'),
  ('40000000-0000-4000-8000-000000000105', '20000000-0000-4000-8000-000000000001', 'Snacks'),
  ('40000000-0000-4000-8000-000000000201', '20000000-0000-4000-8000-000000000002', 'Phones'),
  ('40000000-0000-4000-8000-000000000202', '20000000-0000-4000-8000-000000000002', 'Accessories'),
  ('40000000-0000-4000-8000-000000000203', '20000000-0000-4000-8000-000000000002', 'Services'),
  ('40000000-0000-4000-8000-000000000301', '20000000-0000-4000-8000-000000000003', 'Breads');

-- -----------------------------------------------------------------------------
-- Products (start at 0 stock; opening stock is added as purchase movements)
-- -----------------------------------------------------------------------------
insert into public.products (id, shop_id, category_id, name, sku, barcode, unit, sell_price, tax_rate, low_stock_threshold, track_stock) values
  -- Green Valley Grocery
  ('50000000-0000-4000-8000-000000000101', '20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000101', 'Bananas',              'GV-FV-001', '2000000000101', 'kg',     200.00, null, 10, true),
  ('50000000-0000-4000-8000-000000000102', '20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000101', 'Red Apples',           'GV-FV-002', '2000000000102', 'kg',     450.00, null, 10, true),
  ('50000000-0000-4000-8000-000000000103', '20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000101', 'Tomatoes',             'GV-FV-003', '2000000000103', 'kg',     180.00, null,  8, true),
  ('50000000-0000-4000-8000-000000000104', '20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000102', 'Whole Milk 1L',        'GV-DA-001', '2000000000104', 'pcs',    280.00, null, 15, true),
  ('50000000-0000-4000-8000-000000000105', '20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000102', 'Cheddar Cheese 200g',  'GV-DA-002', '2000000000105', 'pcs',    950.00, null,  5, true),
  ('50000000-0000-4000-8000-000000000106', '20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000102', 'Greek Yogurt 500g',    'GV-DA-003', '2000000000106', 'pcs',    480.00, null,  5, true),
  ('50000000-0000-4000-8000-000000000107', '20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000103', 'White Bread Loaf',     'GV-BK-001', '2000000000107', 'pcs',    200.00, null, 10, true),
  ('50000000-0000-4000-8000-000000000108', '20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000103', 'Croissant',            'GV-BK-002', '2000000000108', 'pcs',    180.00, null,  6, true),
  ('50000000-0000-4000-8000-000000000109', '20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000104', 'Orange Juice 1L',      'GV-BV-001', '2000000000109', 'pcs',    520.00, null,  8, true),
  ('50000000-0000-4000-8000-000000000110', '20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000104', 'Mineral Water 500ml',  'GV-BV-002', '2000000000110', 'pcs',    70.00, 0.00, 24, true),
  ('50000000-0000-4000-8000-000000000111', '20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000104', 'Cola 330ml',           'GV-BV-003', '2000000000111', 'pcs',    120.00, null, 12, true),
  ('50000000-0000-4000-8000-000000000112', '20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000105', 'Potato Chips 150g',    'GV-SN-001', '2000000000112', 'pcs',    250.00, null, 10, true),
  ('50000000-0000-4000-8000-000000000113', '20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000105', 'Chocolate Bar',        'GV-SN-002', '2000000000113', 'pcs',    300.00, null, 10, true),
  -- City Mobile Hub
  ('50000000-0000-4000-8000-000000000201', '20000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000201', 'Phone X1 128GB',               'CMH-PH-001', '3000000000201', 'pcs', 139999.00, null,  2, true),
  ('50000000-0000-4000-8000-000000000202', '20000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000201', 'Phone Lite 64GB',              'CMH-PH-002', '3000000000202', 'pcs', 54999.00, null,  3, true),
  ('50000000-0000-4000-8000-000000000203', '20000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000202', 'USB-C Charger 25W',            'CMH-AC-001', '3000000000203', 'pcs',  3499.00, null, 10, true),
  ('50000000-0000-4000-8000-000000000204', '20000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000202', 'Wireless Earbuds',             'CMH-AC-002', '3000000000204', 'pcs',  8999.00, null,  5, true),
  ('50000000-0000-4000-8000-000000000205', '20000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000202', 'Tempered Glass Protector',     'CMH-AC-003', '3000000000205', 'pcs',   999.00, null, 20, true),
  ('50000000-0000-4000-8000-000000000206', '20000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000202', 'Silicone Phone Case',          'CMH-AC-004', '3000000000206', 'pcs',  1499.00, null, 15, true),
  ('50000000-0000-4000-8000-000000000207', '20000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000203', 'Screen Repair Service',        'CMH-SV-001', null,            'job',  12000.00, null,  0, false),
  -- Sunset Bakery
  ('50000000-0000-4000-8000-000000000301', '20000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000301', 'Sourdough Loaf',  'SB-BR-001', null, 'pcs', 900.00, null, 5, true),
  ('50000000-0000-4000-8000-000000000302', '20000000-0000-4000-8000-000000000003', '40000000-0000-4000-8000-000000000301', 'Baguette',        'SB-BR-002', null, 'pcs', 450.00, null, 5, true);

insert into public.product_costs (product_id, shop_id, cost_price) values
  ('50000000-0000-4000-8000-000000000101', '20000000-0000-4000-8000-000000000001', 140.00),
  ('50000000-0000-4000-8000-000000000102', '20000000-0000-4000-8000-000000000001', 320.00),
  ('50000000-0000-4000-8000-000000000103', '20000000-0000-4000-8000-000000000001', 120.00),
  ('50000000-0000-4000-8000-000000000104', '20000000-0000-4000-8000-000000000001', 220.00),
  ('50000000-0000-4000-8000-000000000105', '20000000-0000-4000-8000-000000000001', 720.00),
  ('50000000-0000-4000-8000-000000000106', '20000000-0000-4000-8000-000000000001', 340.00),
  ('50000000-0000-4000-8000-000000000107', '20000000-0000-4000-8000-000000000001', 150.00),
  ('50000000-0000-4000-8000-000000000108', '20000000-0000-4000-8000-000000000001', 90.00),
  ('50000000-0000-4000-8000-000000000109', '20000000-0000-4000-8000-000000000001', 380.00),
  ('50000000-0000-4000-8000-000000000110', '20000000-0000-4000-8000-000000000001', 40.00),
  ('50000000-0000-4000-8000-000000000111', '20000000-0000-4000-8000-000000000001', 80.00),
  ('50000000-0000-4000-8000-000000000112', '20000000-0000-4000-8000-000000000001', 170.00),
  ('50000000-0000-4000-8000-000000000113', '20000000-0000-4000-8000-000000000001', 200.00),
  ('50000000-0000-4000-8000-000000000201', '20000000-0000-4000-8000-000000000002', 118000.00),
  ('50000000-0000-4000-8000-000000000202', '20000000-0000-4000-8000-000000000002', 44000.00),
  ('50000000-0000-4000-8000-000000000203', '20000000-0000-4000-8000-000000000002', 2100.00),
  ('50000000-0000-4000-8000-000000000204', '20000000-0000-4000-8000-000000000002', 5800.00),
  ('50000000-0000-4000-8000-000000000205', '20000000-0000-4000-8000-000000000002', 250.00),
  ('50000000-0000-4000-8000-000000000206', '20000000-0000-4000-8000-000000000002', 450.00),
  ('50000000-0000-4000-8000-000000000207', '20000000-0000-4000-8000-000000000002', 6500.00),
  ('50000000-0000-4000-8000-000000000301', '20000000-0000-4000-8000-000000000003', 400.00),
  ('50000000-0000-4000-8000-000000000302', '20000000-0000-4000-8000-000000000003', 180.00);

-- Opening stock. Cola is left low and Chocolate Bar at 0 to demo stock alerts.
insert into public.inventory_movements (shop_id, product_id, movement_type, quantity_change, note, created_by, created_at)
select p.shop_id, p.id, 'purchase', s.qty, 'Opening stock',
       case p.shop_id
         when '20000000-0000-4000-8000-000000000001' then '30000000-0000-4000-8000-000000000011'::uuid
         when '20000000-0000-4000-8000-000000000002' then '30000000-0000-4000-8000-000000000021'::uuid
         else '30000000-0000-4000-8000-000000000031'::uuid
       end,
       now() - interval '7 days'
from (values
  ('50000000-0000-4000-8000-000000000101'::uuid,  50),
  ('50000000-0000-4000-8000-000000000102'::uuid,  40),
  ('50000000-0000-4000-8000-000000000103'::uuid,  30),
  ('50000000-0000-4000-8000-000000000104'::uuid,  60),
  ('50000000-0000-4000-8000-000000000105'::uuid,  25),
  ('50000000-0000-4000-8000-000000000106'::uuid,  20),
  ('50000000-0000-4000-8000-000000000107'::uuid,  30),
  ('50000000-0000-4000-8000-000000000108'::uuid,  24),
  ('50000000-0000-4000-8000-000000000109'::uuid,  35),
  ('50000000-0000-4000-8000-000000000110'::uuid, 120),
  ('50000000-0000-4000-8000-000000000111'::uuid,   5),
  ('50000000-0000-4000-8000-000000000112'::uuid,  40),
  ('50000000-0000-4000-8000-000000000201'::uuid,   8),
  ('50000000-0000-4000-8000-000000000202'::uuid,  12),
  ('50000000-0000-4000-8000-000000000203'::uuid,  40),
  ('50000000-0000-4000-8000-000000000204'::uuid,  15),
  ('50000000-0000-4000-8000-000000000205'::uuid, 100),
  ('50000000-0000-4000-8000-000000000206'::uuid,  60),
  ('50000000-0000-4000-8000-000000000301'::uuid,  10),
  ('50000000-0000-4000-8000-000000000302'::uuid,  12)
) as s (product_id, qty)
join public.products p on p.id = s.product_id;

-- A damaged-stock example.
insert into public.inventory_movements (shop_id, product_id, movement_type, quantity_change, note, created_by, created_at) values
  ('20000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000103', 'damage', -2,
   'Spoiled in storage', '30000000-0000-4000-8000-000000000011', now() - interval '3 days');

-- -----------------------------------------------------------------------------
-- Customers
-- -----------------------------------------------------------------------------
insert into public.customers (id, shop_id, name, phone, email) values
  ('60000000-0000-4000-8000-000000000101', '20000000-0000-4000-8000-000000000001', 'John Carter', '+92 300 1234567', 'john.carter@example.com'),
  ('60000000-0000-4000-8000-000000000102', '20000000-0000-4000-8000-000000000001', 'Maria Lopez', '+92 321 7654321', null),
  ('60000000-0000-4000-8000-000000000201', '20000000-0000-4000-8000-000000000002', 'Alex Kim',    '+92 333 5552001', 'alex.kim@example.com');

-- -----------------------------------------------------------------------------
-- Shifts and sales, created through the real business functions while
-- "acting as" each cashier, so totals, tax, stock and receipts are realistic.
-- -----------------------------------------------------------------------------
do $$
declare
  v_sale        public.sales;
  v_shift       public.shifts;
  v_cash_total  numeric := 0;
  v_void_sale   uuid;
begin
  -- Green Valley · Sam (cashier 1): yesterday's shift, closed ------------------
  perform pg_temp.act_as('30000000-0000-4000-8000-000000000012');
  v_shift := public.open_shift(5000);

  v_sale := public.create_sale(
    '[{"product_id":"50000000-0000-4000-8000-000000000101","quantity":1.5},
      {"product_id":"50000000-0000-4000-8000-000000000104","quantity":2},
      {"product_id":"50000000-0000-4000-8000-000000000107","quantity":1}]'::jsonb,
    'cash', 1500, '60000000-0000-4000-8000-000000000101');
  v_cash_total := v_cash_total + v_sale.total;

  v_sale := public.create_sale(
    '[{"product_id":"50000000-0000-4000-8000-000000000109","quantity":2},
      {"product_id":"50000000-0000-4000-8000-000000000112","quantity":1,"discount_amount":20}]'::jsonb,
    'card', 100000);
  update public.sales set amount_paid = total, change_due = 0 where id = v_sale.id;  -- card: exact amount

  v_sale := public.create_sale(
    '[{"product_id":"50000000-0000-4000-8000-000000000105","quantity":1},
      {"product_id":"50000000-0000-4000-8000-000000000106","quantity":1},
      {"product_id":"50000000-0000-4000-8000-000000000111","quantity":2}]'::jsonb,
    'cash', 2000);
  v_void_sale := v_sale.id;   -- voided by the owner below; not counted as cash

  v_sale := public.create_sale(
    '[{"product_id":"50000000-0000-4000-8000-000000000102","quantity":2},
      {"product_id":"50000000-0000-4000-8000-000000000108","quantity":4}]'::jsonb,
    'cash', 2000, '60000000-0000-4000-8000-000000000102');
  v_cash_total := v_cash_total + v_sale.total;

  -- Owner voids one sale (stock goes back).
  perform pg_temp.act_as('30000000-0000-4000-8000-000000000011');
  perform public.void_sale(v_void_sale, 'Customer changed their mind');

  -- Sam closes the shift Rs 100 short, to demo a cash discrepancy.
  perform pg_temp.act_as('30000000-0000-4000-8000-000000000012');
  v_shift := public.close_shift(5000 + v_cash_total - 100, 'Drawer was Rs 100 short');

  -- Move that whole shift to yesterday.
  update public.shifts set opened_at = now() - interval '1 day 8 hours',
                           closed_at = now() - interval '1 day',
                           created_at = now() - interval '1 day 8 hours'
   where id = v_shift.id;
  update public.sales set created_at = now() - interval '1 day 4 hours',
                          voided_at  = case when voided_at is not null then now() - interval '1 day 2 hours' end
   where shift_id = v_shift.id;
  update public.sale_items si set created_at = s.created_at
    from public.sales s where s.id = si.sale_id and s.shift_id = v_shift.id;
  update public.inventory_movements im set created_at = s.created_at
    from public.sales s where s.id = im.sale_id and s.shift_id = v_shift.id;

  -- Green Valley · Priya (cashier 2): today's shift, still open ---------------
  perform pg_temp.act_as('30000000-0000-4000-8000-000000000013');
  perform public.open_shift(3000);

  v_sale := public.create_sale(
    '[{"product_id":"50000000-0000-4000-8000-000000000110","quantity":6},
      {"product_id":"50000000-0000-4000-8000-000000000108","quantity":2}]'::jsonb,
    'mobile', 100000);
  update public.sales set amount_paid = total, change_due = 0 where id = v_sale.id;

  v_sale := public.create_sale(
    '[{"product_id":"50000000-0000-4000-8000-000000000103","quantity":1.25},
      {"product_id":"50000000-0000-4000-8000-000000000111","quantity":1}]'::jsonb,
    'cash', 500);

  -- City Mobile Hub · Lee: shift two days ago, closed -------------------------
  perform pg_temp.act_as('30000000-0000-4000-8000-000000000022');
  v_shift := public.open_shift(10000);
  v_cash_total := 0;

  v_sale := public.create_sale(
    '[{"product_id":"50000000-0000-4000-8000-000000000202","quantity":1},
      {"product_id":"50000000-0000-4000-8000-000000000206","quantity":1,"discount_amount":100},
      {"product_id":"50000000-0000-4000-8000-000000000205","quantity":1}]'::jsonb,
    'cash', 70000, '60000000-0000-4000-8000-000000000201');
  v_cash_total := v_cash_total + v_sale.total;

  v_sale := public.create_sale(
    '[{"product_id":"50000000-0000-4000-8000-000000000207","quantity":1}]'::jsonb,
    'card', 100000);
  update public.sales set amount_paid = total, change_due = 0 where id = v_sale.id;

  v_sale := public.create_sale(
    '[{"product_id":"50000000-0000-4000-8000-000000000203","quantity":2},
      {"product_id":"50000000-0000-4000-8000-000000000204","quantity":1}]'::jsonb,
    'cash', 20000);
  v_cash_total := v_cash_total + v_sale.total;

  v_shift := public.close_shift(10000 + v_cash_total);

  update public.shifts set opened_at = now() - interval '2 days 9 hours',
                           closed_at = now() - interval '2 days 1 hour',
                           created_at = now() - interval '2 days 9 hours'
   where id = v_shift.id;
  update public.sales set created_at = now() - interval '2 days 5 hours' where shift_id = v_shift.id;
  update public.sale_items si set created_at = s.created_at
    from public.sales s where s.id = si.sale_id and s.shift_id = v_shift.id;
  update public.inventory_movements im set created_at = s.created_at
    from public.sales s where s.id = im.sale_id and s.shift_id = v_shift.id;

  -- Stop acting as a user.
  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
end;
$$;

-- -----------------------------------------------------------------------------
-- Activity log samples
-- -----------------------------------------------------------------------------
insert into public.activity_logs (shop_id, actor_id, action, entity_type, entity_id, metadata, created_at) values
  ('20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001', 'shop.created', 'shop', '20000000-0000-4000-8000-000000000001', '{"name":"Green Valley Grocery"}', now() - interval '30 days'),
  ('20000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000001', 'shop.created', 'shop', '20000000-0000-4000-8000-000000000002', '{"name":"City Mobile Hub"}',      now() - interval '3 days'),
  ('20000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000001', 'shop.created', 'shop', '20000000-0000-4000-8000-000000000003', '{"name":"Sunset Bakery"}',        now() - interval '45 days'),
  ('20000000-0000-4000-8000-000000000003', '30000000-0000-4000-8000-000000000001', 'shop.suspended', 'shop', '20000000-0000-4000-8000-000000000003', '{"reason":"Subscription past due"}', now() - interval '15 days'),
  ('20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000011', 'staff.created', 'profile', '30000000-0000-4000-8000-000000000012', '{"role":"cashier","name":"Sam Taylor"}', now() - interval '29 days'),
  ('20000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000011', 'staff.created', 'profile', '30000000-0000-4000-8000-000000000013', '{"role":"cashier","name":"Priya Shah"}', now() - interval '20 days');
