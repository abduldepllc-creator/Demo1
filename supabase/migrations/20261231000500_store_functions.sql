-- K&K Traders: 5 of 7 - functions for the newer shop features.

begin;

create or replace function public.get_store_settings()
returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_build_object(
    'shippingFee', shipping_fee,
    'freeShippingThreshold', free_shipping_threshold,
    'phone', phone,
    'whatsapp', whatsapp,
    'email', email,
    'address', address,
    'facebookUrl', facebook_url,
    'instagramUrl', instagram_url,
    'tiktokUrl', tiktok_url,
    'announcements', to_jsonb(announcements)
  )
  from public.store_settings where id = 1;
$$;

-- Adds the review score to every product card.
create or replace function public.product_card(p public.products)
returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_build_object(
    'id', p.id,
    'name', p.name,
    'slug', p.slug,
    'price', p.price,
    'compareAtPrice', p.compare_at_price,
    'shortDescription', p.short_description,
    'images', coalesce((
      select jsonb_agg(jsonb_build_object('url', i.url, 'alt', coalesce(i.alt, p.name)) order by i.sort_order, i.id)
      from (
        select * from public.product_images
        where product_id = p.id order by sort_order, id limit 2
      ) i
    ), '[]'),
    'inStock', exists (
      select 1 from public.product_variants v where v.product_id = p.id and v.stock > 0
    ),
    'singleVariantId', (
      select case when count(*) = 1 then min(v.id::text) end
      from public.product_variants v where v.product_id = p.id
    )
  ) || (
    select jsonb_build_object('rating', round(avg(r.rating), 1), 'reviewCount', count(*))
    from public.reviews r where r.product_id = p.id and r.is_approved
  );
$$;

create function public.get_reviews(p_slug text)
returns jsonb
language sql stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', r.id, 'name', r.name, 'rating', r.rating, 'comment', r.comment,
    'verified', r.is_verified, 'reply', r.reply, 'createdAt', r.created_at
  ) order by r.created_at desc), '[]')
  from (
    select r.* from public.reviews r join public.products p on p.id = r.product_id
    where p.slug = p_slug and r.is_approved
    order by r.created_at desc limit 50
  ) r;
$$;

-- The phone number is only used to check for an order. It is not stored.
create function public.submit_review(p_slug text, p_name text, p_rating integer, p_comment text, p_phone text default null)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_product uuid;
begin
  select id into v_product from public.products where slug = p_slug and is_active;
  if v_product is null then raise exception 'ITEM_UNAVAILABLE'; end if;
  insert into public.reviews (product_id, name, rating, comment, is_verified)
  values (v_product, trim(p_name), p_rating, trim(p_comment), exists (
    select 1 from public.orders o join public.order_items i on i.order_id = o.id
    where i.product_id = v_product and o.status <> 'cancelled'
      and o.phone = public.normalize_phone(p_phone)
  ));
end;
$$;

create function public.get_banners()
returns jsonb
language sql stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', id, 'title', title, 'subtitle', subtitle, 'imageUrl', image_url,
    'ctaLabel', cta_label, 'ctaHref', cta_href, 'theme', theme
  ) order by sort_order, created_at), '[]')
  from public.banners where is_active;
$$;

create function public.get_popups()
returns jsonb
language sql stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', id, 'type', type, 'title', title, 'body', body, 'imageUrl', image_url,
    'couponCode', coupon_code, 'ctaLabel', cta_label, 'ctaHref', cta_href,
    'position', position, 'theme', theme, 'trigger', trigger, 'triggerValue', trigger_value,
    'frequency', frequency, 'pages', pages,
    -- An edited popup counts as new, so people who closed it see it again.
    'version', extract(epoch from updated_at)::bigint
  ) order by sort_order, created_at), '[]')
  from public.popups
  where is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now());
$$;

create function public.get_catalog_version()
returns bigint
language sql stable
set search_path = ''
as $$
  select version from public.catalog_version where id = 1;
$$;

create function public.subscribe(p_email text)
returns void
language sql security definer
set search_path = ''
as $$
  insert into public.subscribers (email) values (lower(trim(p_email))) on conflict do nothing;
$$;

-- What a code is worth for a cart: {ok, code, discount} or {ok: false, reason}.
create function public.check_coupon(p_code text, p_subtotal integer)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  c public.coupons;
begin
  select * into c from public.coupons where code = upper(trim(p_code)) and is_active;
  if not found or c.starts_at > now() then
    return jsonb_build_object('ok', false, 'reason', 'NOT_FOUND');
  elsif c.ends_at <= now() then
    return jsonb_build_object('ok', false, 'reason', 'EXPIRED');
  elsif c.used_count >= c.usage_limit then
    return jsonb_build_object('ok', false, 'reason', 'USED_UP');
  elsif p_subtotal < c.min_subtotal then
    return jsonb_build_object('ok', false, 'reason', 'MIN_SUBTOTAL', 'minSubtotal', c.min_subtotal);
  end if;
  return jsonb_build_object('ok', true, 'code', c.code, 'discount', least(
    p_subtotal,
    c.max_discount,
    case c.type when 'percent' then (p_subtotal::bigint * c.value / 100)::integer else c.value end
  ));
end;
$$;

create or replace function public.order_json(o public.orders)
returns jsonb
language sql stable
set search_path = ''
as $$
  select jsonb_build_object(
    'orderNumber', o.order_number,
    'status', o.status,
    'paymentMethod', o.payment_method,
    'customerName', o.customer_name,
    'city', o.city,
    'subtotal', o.subtotal,
    'couponCode', o.coupon_code,
    'discount', o.discount,
    'shippingFee', o.shipping_fee,
    'total', o.total,
    'createdAt', o.created_at,
    'items', (
      select jsonb_agg(jsonb_build_object(
        'name', i.product_name,
        'options', i.options,
        'image', i.image_url,
        'unitPrice', i.unit_price,
        'quantity', i.quantity
      ) order by i.product_name, i.id)
      from public.order_items i where i.order_id = o.id
    )
  );
$$;

-- Same as before, plus discount codes. New problem: COUPON_INVALID.
drop function public.place_order(uuid, jsonb, jsonb, integer);
create function public.place_order(
  p_idempotency_key uuid,
  p_customer        jsonb,   -- {name, phone, email, address, city, province, notes}
  p_items           jsonb,   -- [{variantId, quantity}]
  p_expected_total  integer, -- the total the customer saw
  p_coupon          text default null
)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_order    public.orders;
  v_settings public.store_settings;
  v_lines    integer;
  v_found    integer;
  v_short    boolean;
  v_subtotal bigint;
  v_shipping integer;
  v_coupon   jsonb;
  v_discount integer := 0;
begin
  -- A repeated submit waits here, then gets the order that already exists.
  perform pg_advisory_xact_lock(hashtextextended(p_idempotency_key::text, 0));
  select * into v_order from public.orders where idempotency_key = p_idempotency_key;
  if found then
    return jsonb_build_object('orderNumber', v_order.order_number, 'accessToken', v_order.access_token);
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 100 then
    raise exception 'CART_EMPTY';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_items) as x("variantId" uuid, quantity integer)
    where x."variantId" is null or x.quantity is null or x.quantity not between 1 and 100
  ) then
    raise exception 'ITEM_UNAVAILABLE';
  end if;

  -- Lock the variants in a fixed order so two orders cannot sell the same
  -- last piece and cannot block each other.
  perform 1 from public.product_variants
   where id in (select x."variantId" from jsonb_to_recordset(p_items) as x("variantId" uuid))
   order by id
   for update;

  with wanted as (
    select x."variantId" as id, sum(x.quantity) as quantity
    from jsonb_to_recordset(p_items) as x("variantId" uuid, quantity integer)
    group by x."variantId"
  )
  select count(*), count(p.id), coalesce(bool_or(v.stock < w.quantity), false),
         coalesce(sum(coalesce(v.price, p.price)::bigint * w.quantity), 0)
    into v_lines, v_found, v_short, v_subtotal
    from wanted w
    left join public.product_variants v on v.id = w.id
    left join public.products p on p.id = v.product_id and p.is_active;

  if v_found <> v_lines then raise exception 'ITEM_UNAVAILABLE'; end if;
  if v_short then raise exception 'OUT_OF_STOCK'; end if;

  if nullif(trim(p_coupon), '') is not null then
    -- Locked, so a code with one use left cannot be used by two orders.
    perform 1 from public.coupons where code = upper(trim(p_coupon)) for update;
    v_coupon := public.check_coupon(p_coupon, v_subtotal::integer);
    if not (v_coupon ->> 'ok')::boolean then raise exception 'COUPON_INVALID'; end if;
    v_discount := (v_coupon ->> 'discount')::integer;
  end if;

  select * into v_settings from public.store_settings where id = 1;
  v_shipping := case
    when v_subtotal >= v_settings.free_shipping_threshold then 0
    else v_settings.shipping_fee
  end;

  if p_expected_total is distinct from v_subtotal - v_discount + v_shipping then
    raise exception 'PRICE_CHANGED';
  end if;

  if v_coupon is not null then
    update public.coupons set used_count = used_count + 1 where code = v_coupon ->> 'code';
  end if;

  insert into public.orders (
    idempotency_key, customer_name, phone, email, address, city, province, notes,
    subtotal, coupon_code, discount, shipping_fee, total
  ) values (
    p_idempotency_key,
    trim(p_customer ->> 'name'),
    public.normalize_phone(p_customer ->> 'phone'),
    nullif(trim(p_customer ->> 'email'), ''),
    trim(p_customer ->> 'address'),
    trim(p_customer ->> 'city'),
    trim(p_customer ->> 'province'),
    nullif(trim(p_customer ->> 'notes'), ''),
    v_subtotal, v_coupon ->> 'code', v_discount, v_shipping, v_subtotal - v_discount + v_shipping
  ) returning * into v_order;

  with wanted as (
    select x."variantId" as id, sum(x.quantity)::integer as quantity
    from jsonb_to_recordset(p_items) as x("variantId" uuid, quantity integer)
    group by x."variantId"
  ),
  taken as (
    update public.product_variants v
       set stock = v.stock - w.quantity
      from wanted w
     where v.id = w.id
    returning v.id, v.product_id, v.options, v.price, w.quantity
  )
  insert into public.order_items (
    order_id, product_id, variant_id, product_name, options, image_url, unit_price, quantity
  )
  select v_order.id, p.id, t.id, p.name, t.options,
         (select i.url from public.product_images i
           where i.product_id = p.id order by i.sort_order, i.id limit 1),
         coalesce(t.price, p.price), t.quantity
    from taken t join public.products p on p.id = t.product_id;

  return jsonb_build_object('orderNumber', v_order.order_number, 'accessToken', v_order.access_token);
end;
$$;

commit;
