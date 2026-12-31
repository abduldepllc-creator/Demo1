-- K&K Traders: 7 of 8 - orders sent through WhatsApp.
--
-- A customer can finish the checkout with "Order on WhatsApp". The order is
-- saved like any other, so stock and coupons stay correct, and is marked here
-- so the owner knows to expect a WhatsApp message.

begin;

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

commit;

-- The Supabase API learns about the new functions at once.
notify pgrst, 'reload schema';
