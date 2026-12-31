-- K&K Traders: 9 of 9 - cost prices and the profit report.
--
-- What the shop pays for its products is nobody else's business. Visitors may
-- read the products table, so costs are kept in tables of their own, which only
-- the admin panel can open.

begin;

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

commit;

-- The Supabase API learns about the new functions at once.
notify pgrst, 'reload schema';
