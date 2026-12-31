-- K&K Traders: 2 of 3 - who can read and write what.
--
-- Visitors can read the active catalogue. They have no direct access to orders
-- or messages: those go through the functions in the next migration, which
-- validate everything.

begin;

alter table public.store_settings   enable row level security;
alter table public.categories       enable row level security;
alter table public.products         enable row level security;
alter table public.product_images   enable row level security;
alter table public.product_variants enable row level security;
alter table public.orders           enable row level security;
alter table public.order_items      enable row level security;
alter table public.contact_messages enable row level security;

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

grant usage on schema public to anon, authenticated, service_role;
grant select on
  public.store_settings, public.categories, public.products,
  public.product_images, public.product_variants
to anon, authenticated;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

create policy "Anyone can read settings" on public.store_settings
  for select to anon, authenticated using (true);

create policy "Anyone can read active categories" on public.categories
  for select to anon, authenticated using (is_active);

create policy "Anyone can read active products" on public.products
  for select to anon, authenticated using (is_active);

create policy "Anyone can read images of active products" on public.product_images
  for select to anon, authenticated using (
    exists (select 1 from public.products p where p.id = product_id and p.is_active)
  );

create policy "Anyone can read variants of active products" on public.product_variants
  for select to anon, authenticated using (
    exists (select 1 from public.products p where p.id = product_id and p.is_active)
  );

commit;
