-- K&K Traders: 3 of 7 - the functions the website calls.
--
-- The website never queries tables directly. Each read or write is one function
-- here, so a page needs one database round trip and the rules live in one place.

begin;

-- ---------------------------------------------------------------- catalogue

-- The fields a product card needs.
create function public.product_card(p public.products)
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
    -- Set only when there is nothing to choose, so a card can add to the cart.
    'singleVariantId', (
      select case when count(*) = 1 then min(v.id::text) end
      from public.product_variants v where v.product_id = p.id
    )
  );
$$;

create function public.get_store_settings()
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
    'tiktokUrl', tiktok_url
  )
  from public.store_settings where id = 1;
$$;

-- All active categories as a flat list, parents before children.
-- productCount includes the products of sub-categories.
create function public.get_categories()
returns jsonb
language sql stable
set search_path = ''
as $$
  with recursive tree as (
    select id as root_id, id from public.categories where is_active
    union
    select t.root_id, c.id
    from tree t join public.categories c on c.parent_id = t.id
    where c.is_active
  ),
  counts as (
    select t.root_id, count(p.id) as total
    from tree t left join public.products p on p.category_id = t.id and p.is_active
    group by t.root_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', c.id,
    'parentId', c.parent_id,
    'name', c.name,
    'slug', c.slug,
    'description', c.description,
    'imageUrl', c.image_url,
    'productCount', n.total
  ) order by c.parent_id nulls first, c.sort_order, c.name), '[]')
  from public.categories c join counts n on n.root_id = c.id
  where c.is_active;
$$;

-- Product listing: filters, search, sorting and paging in one call.
create function public.get_products(
  p_category text    default null,
  p_search   text    default null,
  p_min      integer default null,
  p_max      integer default null,
  p_in_stock boolean default false,
  p_on_sale  boolean default false,
  p_featured boolean default false,
  p_slugs    text[]  default null,
  p_exclude  text    default null,
  p_sort     text    default 'newest',
  p_limit    integer default 24,
  p_offset   integer default 0
)
returns jsonb
language plpgsql stable
set search_path = ''
as $$
declare
  v_query  tsquery;
  v_result jsonb;
begin
  if nullif(trim(p_search), '') is not null then
    -- "red shoe" becomes red:* & shoe:* so partial words match while typing.
    select to_tsquery('english', string_agg(word || ':*', ' & '))
      into v_query
      from regexp_split_to_table(lower(left(p_search, 100)), '[^[:alnum:]]+') as word
     where word <> '';
    if v_query is null or numnode(v_query) = 0 then
      return jsonb_build_object('items', '[]'::jsonb, 'total', 0);
    end if;
  end if;

  with recursive cats as (
    select id from public.categories where slug = p_category and is_active
    union
    select c.id from public.categories c join cats on c.parent_id = cats.id where c.is_active
  ),
  matched as (
    select p.*, case when v_query is null then 0 else ts_rank(p.search_vector, v_query) end as rank
    from public.products p
    where p.is_active
      and (p_category is null or p.category_id in (select id from cats))
      and (v_query is null or p.search_vector @@ v_query)
      and (p_min is null or p.price >= p_min)
      and (p_max is null or p.price <= p_max)
      and (not p_on_sale or p.compare_at_price is not null)
      and (not p_featured or p.is_featured)
      and (p_slugs is null or p.slug = any (p_slugs))
      and (p_exclude is null or p.slug <> p_exclude)
      and (not p_in_stock or exists (
        select 1 from public.product_variants v where v.product_id = p.id and v.stock > 0
      ))
  ),
  page as (
    select m.id, row_number() over (
      order by
        case when p_sort = 'price-asc'  then m.price end asc,
        case when p_sort = 'price-desc' then m.price end desc,
        case when p_sort = 'relevance'  then m.rank end desc,
        m.created_at desc, m.id
    ) as position
    from matched m
    order by position
    limit least(greatest(p_limit, 1), 100) offset greatest(p_offset, 0)
  )
  select jsonb_build_object(
    'items', coalesce((
      select jsonb_agg(public.product_card(p) order by page.position)
      from page join public.products p on p.id = page.id
    ), '[]'),
    'total', (select count(*) from matched)
  ) into v_result;

  return v_result;
end;
$$;

-- Everything the product page shows, or NULL when the product does not exist.
create function public.get_product(p_slug text)
returns jsonb
language sql stable
set search_path = ''
as $$
  select public.product_card(p) || jsonb_build_object(
    'description', p.description,
    'specs', p.specs,
    'images', coalesce((
      select jsonb_agg(jsonb_build_object('url', i.url, 'alt', coalesce(i.alt, p.name)) order by i.sort_order, i.id)
      from public.product_images i where i.product_id = p.id
    ), '[]'),
    'variants', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', v.id,
        'sku', v.sku,
        'options', v.options,
        'price', coalesce(v.price, p.price),
        'stock', v.stock
      ) order by v.sort_order, v.id)
      from public.product_variants v where v.product_id = p.id
    ), '[]'),
    'category', (
      select jsonb_build_object('name', c.name, 'slug', c.slug)
      from public.categories c where c.id = p.category_id
    )
  )
  from public.products p
  where p.slug = p_slug and p.is_active;
$$;

-- Slugs for the sitemap and for pre-building product pages.
create function public.get_product_slugs(p_limit integer default 50000)
returns jsonb
language sql stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('slug', s.slug, 'updatedAt', s.updated_at)), '[]')
  from (
    select slug, updated_at from public.products
    where is_active order by is_featured desc, created_at desc limit p_limit
  ) s;
$$;

-- Current price and stock for the lines in a cart.
-- Variants that are no longer sold are simply missing from the result.
create function public.get_cart_variants(p_ids uuid[])
returns jsonb
language sql stable
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'variantId', v.id,
    'slug', p.slug,
    'name', p.name,
    'options', v.options,
    'price', coalesce(v.price, p.price),
    'stock', v.stock,
    'image', (
      select i.url from public.product_images i
      where i.product_id = p.id order by i.sort_order, i.id limit 1
    )
  )), '[]')
  from public.product_variants v
  join public.products p on p.id = v.product_id
  where v.id = any (p_ids[1:100]) and p.is_active;
$$;

-- ------------------------------------------------------------------- orders

-- Accepts 0300 1234567, +92 300 1234567 and 0092... and returns 03001234567.
create function public.normalize_phone(p_phone text)
returns text
language sql immutable
set search_path = ''
as $$
  select regexp_replace(regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g'), '^(0092|92|0)?3', '03');
$$;

create function public.order_json(o public.orders)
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

-- Creates an order. Prices, delivery and totals are always calculated here;
-- the browser only says which variants and how many.
--
-- Problems the customer can fix are raised with these messages:
--   CART_EMPTY, ITEM_UNAVAILABLE, OUT_OF_STOCK, PRICE_CHANGED
create function public.place_order(
  p_idempotency_key uuid,
  p_customer        jsonb,   -- {name, phone, email, address, city, province, notes}
  p_items           jsonb,   -- [{variantId, quantity}]
  p_expected_total  integer  -- the total the customer saw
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

  select * into v_settings from public.store_settings where id = 1;
  v_shipping := case
    when v_subtotal >= v_settings.free_shipping_threshold then 0
    else v_settings.shipping_fee
  end;

  if p_expected_total is distinct from v_subtotal + v_shipping then
    raise exception 'PRICE_CHANGED';
  end if;

  insert into public.orders (
    idempotency_key, customer_name, phone, email, address, city, province, notes,
    subtotal, shipping_fee, total
  ) values (
    p_idempotency_key,
    trim(p_customer ->> 'name'),
    public.normalize_phone(p_customer ->> 'phone'),
    nullif(trim(p_customer ->> 'email'), ''),
    trim(p_customer ->> 'address'),
    trim(p_customer ->> 'city'),
    trim(p_customer ->> 'province'),
    nullif(trim(p_customer ->> 'notes'), ''),
    v_subtotal, v_shipping, v_subtotal + v_shipping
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

-- Confirmation page: needs the secret token from the link.
create function public.get_order(p_token uuid)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select public.order_json(o) from public.orders o where o.access_token = p_token;
$$;

-- Track-order page: needs the order number and the phone used for the order.
create function public.track_order(p_order_number text, p_phone text)
returns jsonb
language sql stable security definer
set search_path = ''
as $$
  select public.order_json(o)
  from public.orders o
  where o.order_number = upper(trim(p_order_number))
    and o.phone = public.normalize_phone(p_phone);
$$;

create function public.send_contact_message(p_name text, p_phone text, p_email text, p_message text)
returns void
language sql security definer
set search_path = ''
as $$
  insert into public.contact_messages (name, phone, email, message)
  values (trim(p_name), trim(p_phone), nullif(trim(p_email), ''), trim(p_message));
$$;

-- -------------------------------------------------------------- permissions
-- Postgres lets everyone run new functions by default. Start from nothing and
-- open only what the website calls. The catalogue functions run with the
-- visitor's own rights, so product_card is needed too; order_json is not.

revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function
  public.product_card(public.products),
  public.get_store_settings(),
  public.get_categories(),
  public.get_products(text, text, integer, integer, boolean, boolean, boolean, text[], text, text, integer, integer),
  public.get_product(text),
  public.get_product_slugs(integer),
  public.get_cart_variants(uuid[]),
  public.place_order(uuid, jsonb, jsonb, integer),
  public.get_order(uuid),
  public.track_order(text, text),
  public.send_contact_message(text, text, text, text)
to anon, authenticated;

grant execute on all functions in schema public to service_role;

commit;
