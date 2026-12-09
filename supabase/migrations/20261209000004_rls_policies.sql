-- =============================================================================
-- 004 · Row Level Security
--
-- RLS is ON for every table. With RLS on and no matching policy, access is
-- DENIED, so anything not listed here is forbidden.
--
-- Access summary
-- ┌─────────────────────┬────────────────┬──────────────────────┬─────────────────────────┐
-- │ table               │ super_admin    │ shop_admin (own shop)│ cashier (own shop)      │
-- ├─────────────────────┼────────────────┼──────────────────────┼─────────────────────────┤
-- │ plans               │ all            │ read                 │ read                    │
-- │ shops               │ all            │ read, update*        │ read                    │
-- │ subscriptions       │ all            │ read                 │ —                       │
-- │ profiles            │ all            │ read; update cashiers│ read/update self*       │
-- │ categories          │ —              │ all                  │ read                    │
-- │ products            │ —              │ all                  │ read                    │
-- │ product_costs       │ —              │ all                  │ —                       │
-- │ customers           │ —              │ all                  │ read, create, update    │
-- │ shifts              │ —              │ read                 │ read own  (RPC to write)│
-- │ sales / sale_items  │ —              │ read (RPC to write)  │ read own  (RPC to write)│
-- │ sale_item_costs     │ —              │ read                 │ —                       │
-- │ inventory_movements │ —              │ read, create         │ —                       │
-- │ activity_logs       │ read, create   │ read, create         │ create                  │
-- └─────────────────────┴────────────────┴──────────────────────┴─────────────────────────┘
--  * further restricted by guard triggers in migration 003.
--  The Super Admin sees shop business data only as aggregates via
--  get_platform_stats() (migration 005), not row by row.
-- =============================================================================

alter table public.plans               enable row level security;
alter table public.shops               enable row level security;
alter table public.subscriptions       enable row level security;
alter table public.profiles            enable row level security;
alter table public.categories          enable row level security;
alter table public.products            enable row level security;
alter table public.product_costs       enable row level security;
alter table public.customers           enable row level security;
alter table public.shifts              enable row level security;
alter table public.sales               enable row level security;
alter table public.sale_items          enable row level security;
alter table public.sale_item_costs     enable row level security;
alter table public.inventory_movements enable row level security;
alter table public.activity_logs       enable row level security;

-- ---------------------------------------------------------------------------
-- plans
-- ---------------------------------------------------------------------------
create policy "plans: signed-in users can read"
  on public.plans for select to authenticated
  using (true);

create policy "plans: super admin can insert"
  on public.plans for insert to authenticated
  with check ((select public.is_super_admin()));

create policy "plans: super admin can update"
  on public.plans for update to authenticated
  using ((select public.is_super_admin()))
  with check ((select public.is_super_admin()));

create policy "plans: super admin can delete"
  on public.plans for delete to authenticated
  using ((select public.is_super_admin()));

-- ---------------------------------------------------------------------------
-- shops
-- ---------------------------------------------------------------------------
-- Members can read their shop even when it is suspended, so the app can show
-- a "your shop is suspended" message.
create policy "shops: super admin or members can read"
  on public.shops for select to authenticated
  using (
    (select public.is_super_admin())
    or id = (select p.shop_id from public.profiles p where p.id = (select auth.uid()))
  );

create policy "shops: super admin can insert"
  on public.shops for insert to authenticated
  with check ((select public.is_super_admin()));

create policy "shops: super admin or own shop admin can update"
  on public.shops for update to authenticated
  using (
    (select public.is_super_admin())
    or ((select public.is_shop_admin()) and id = (select public.current_shop_id()))
  )
  with check (
    (select public.is_super_admin())
    or ((select public.is_shop_admin()) and id = (select public.current_shop_id()))
  );

create policy "shops: super admin can delete"
  on public.shops for delete to authenticated
  using ((select public.is_super_admin()));

-- ---------------------------------------------------------------------------
-- subscriptions
-- ---------------------------------------------------------------------------
create policy "subscriptions: super admin or own shop admin can read"
  on public.subscriptions for select to authenticated
  using (
    (select public.is_super_admin())
    or ((select public.is_shop_admin()) and shop_id = (select public.current_shop_id()))
  );

create policy "subscriptions: super admin can insert"
  on public.subscriptions for insert to authenticated
  with check ((select public.is_super_admin()));

create policy "subscriptions: super admin can update"
  on public.subscriptions for update to authenticated
  using ((select public.is_super_admin()))
  with check ((select public.is_super_admin()));

create policy "subscriptions: super admin can delete"
  on public.subscriptions for delete to authenticated
  using ((select public.is_super_admin()));

-- ---------------------------------------------------------------------------
-- profiles
-- Inserts happen only through the auth trigger (handle_new_user).
-- Deleting a user = deleting the auth user (server side), which cascades.
-- ---------------------------------------------------------------------------
create policy "profiles: read self, own shop (admin) or all (super admin)"
  on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or (select public.is_super_admin())
    or ((select public.is_shop_admin()) and shop_id = (select public.current_shop_id()))
  );

create policy "profiles: update self, own cashiers (admin) or all (super admin)"
  on public.profiles for update to authenticated
  using (
    id = (select auth.uid())
    or (select public.is_super_admin())
    or ((select public.is_shop_admin()) and shop_id = (select public.current_shop_id()) and role = 'cashier')
  )
  with check (
    id = (select auth.uid())
    or (select public.is_super_admin())
    or ((select public.is_shop_admin()) and shop_id = (select public.current_shop_id()) and role = 'cashier')
  );

-- ---------------------------------------------------------------------------
-- categories, products: members read, shop admin writes
-- ---------------------------------------------------------------------------
create policy "categories: shop members can read"
  on public.categories for select to authenticated
  using (shop_id = (select public.current_shop_id()));

create policy "categories: shop admin can insert"
  on public.categories for insert to authenticated
  with check ((select public.is_shop_admin()) and shop_id = (select public.current_shop_id()));

create policy "categories: shop admin can update"
  on public.categories for update to authenticated
  using ((select public.is_shop_admin()) and shop_id = (select public.current_shop_id()))
  with check ((select public.is_shop_admin()) and shop_id = (select public.current_shop_id()));

create policy "categories: shop admin can delete"
  on public.categories for delete to authenticated
  using ((select public.is_shop_admin()) and shop_id = (select public.current_shop_id()));

create policy "products: shop members can read"
  on public.products for select to authenticated
  using (shop_id = (select public.current_shop_id()));

create policy "products: shop admin can insert"
  on public.products for insert to authenticated
  with check ((select public.is_shop_admin()) and shop_id = (select public.current_shop_id()));

create policy "products: shop admin can update"
  on public.products for update to authenticated
  using ((select public.is_shop_admin()) and shop_id = (select public.current_shop_id()))
  with check ((select public.is_shop_admin()) and shop_id = (select public.current_shop_id()));

create policy "products: shop admin can delete"
  on public.products for delete to authenticated
  using ((select public.is_shop_admin()) and shop_id = (select public.current_shop_id()));

-- ---------------------------------------------------------------------------
-- product_costs: shop admin only
-- ---------------------------------------------------------------------------
create policy "product_costs: shop admin can read"
  on public.product_costs for select to authenticated
  using ((select public.is_shop_admin()) and shop_id = (select public.current_shop_id()));

create policy "product_costs: shop admin can insert"
  on public.product_costs for insert to authenticated
  with check ((select public.is_shop_admin()) and shop_id = (select public.current_shop_id()));

create policy "product_costs: shop admin can update"
  on public.product_costs for update to authenticated
  using ((select public.is_shop_admin()) and shop_id = (select public.current_shop_id()))
  with check ((select public.is_shop_admin()) and shop_id = (select public.current_shop_id()));

create policy "product_costs: shop admin can delete"
  on public.product_costs for delete to authenticated
  using ((select public.is_shop_admin()) and shop_id = (select public.current_shop_id()));

-- ---------------------------------------------------------------------------
-- customers: members read/create/update, shop admin deletes
-- ---------------------------------------------------------------------------
create policy "customers: shop members can read"
  on public.customers for select to authenticated
  using (shop_id = (select public.current_shop_id()));

create policy "customers: shop members can insert"
  on public.customers for insert to authenticated
  with check (shop_id = (select public.current_shop_id()));

create policy "customers: shop members can update"
  on public.customers for update to authenticated
  using (shop_id = (select public.current_shop_id()))
  with check (shop_id = (select public.current_shop_id()));

create policy "customers: shop admin can delete"
  on public.customers for delete to authenticated
  using ((select public.is_shop_admin()) and shop_id = (select public.current_shop_id()));

-- ---------------------------------------------------------------------------
-- shifts, sales, sale_items: read-only through the API.
-- Writes go through open_shift / close_shift / create_sale / void_sale
-- (migration 005), which validate prices, stock and permissions.
-- ---------------------------------------------------------------------------
create policy "shifts: shop admin reads all, cashier reads own"
  on public.shifts for select to authenticated
  using (
    shop_id = (select public.current_shop_id())
    and ((select public.is_shop_admin()) or cashier_id = (select auth.uid()))
  );

create policy "sales: shop admin reads all, cashier reads own"
  on public.sales for select to authenticated
  using (
    shop_id = (select public.current_shop_id())
    and ((select public.is_shop_admin()) or cashier_id = (select auth.uid()))
  );

create policy "sale_items: shop admin reads all, cashier reads own sales"
  on public.sale_items for select to authenticated
  using (
    shop_id = (select public.current_shop_id())
    and (
      (select public.is_shop_admin())
      or exists (
        select 1 from public.sales s
        where s.id = sale_items.sale_id
          and s.cashier_id = (select auth.uid())
      )
    )
  );

create policy "sale_item_costs: shop admin can read"
  on public.sale_item_costs for select to authenticated
  using ((select public.is_shop_admin()) and shop_id = (select public.current_shop_id()));

-- ---------------------------------------------------------------------------
-- inventory_movements: shop admin reads and records manual movements.
-- 'sale' and 'sale_void' rows are written only by create_sale / void_sale.
-- No update/delete: the trail is append-only.
-- ---------------------------------------------------------------------------
create policy "inventory_movements: shop admin can read"
  on public.inventory_movements for select to authenticated
  using ((select public.is_shop_admin()) and shop_id = (select public.current_shop_id()));

create policy "inventory_movements: shop admin can record manual movements"
  on public.inventory_movements for insert to authenticated
  with check (
    (select public.is_shop_admin())
    and shop_id = (select public.current_shop_id())
    and created_by = (select auth.uid())
    and movement_type in ('purchase', 'adjustment', 'damage')
    and sale_id is null
  );

-- ---------------------------------------------------------------------------
-- activity_logs: append-only
-- ---------------------------------------------------------------------------
create policy "activity_logs: super admin reads all, shop admin reads own shop"
  on public.activity_logs for select to authenticated
  using (
    (select public.is_super_admin())
    or ((select public.is_shop_admin()) and shop_id = (select public.current_shop_id()))
  );

create policy "activity_logs: users log their own actions"
  on public.activity_logs for insert to authenticated
  with check (
    actor_id = (select auth.uid())
    and (
      (select public.is_super_admin())
      or shop_id = (select public.current_shop_id())
    )
  );
