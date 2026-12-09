-- =============================================================================
-- 006 · Privileges
--
-- RLS decides WHICH ROWS a user sees; GRANTs decide whether a role may touch
-- a table/function at all. Defence in depth:
--   * anon (signed-out visitors) gets nothing. This app has no public data.
--   * authenticated gets table access, filtered by the RLS policies in 004.
--   * Functions are callable by signed-in users only. Internal and trigger
--     functions are not callable through the API at all.
-- =============================================================================

-- Signed-out visitors: no access to tables, sequences or functions.
revoke all on all tables    in schema public from anon;
revoke all on all sequences in schema public from anon;
revoke all on all functions in schema public from anon, public;

alter default privileges in schema public revoke all on tables    from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke all on functions from anon, public;

-- Functions signed-in users may call (RLS helpers + RPCs).
grant execute on function
  public.current_user_role(),
  public.current_shop_id(),
  public.is_super_admin(),
  public.is_shop_admin(),
  public.open_shift(numeric),
  public.close_shift(numeric, text),
  public.create_sale(jsonb, public.payment_method, numeric, uuid, text),
  public.void_sale(uuid, text),
  public.get_platform_stats()
to authenticated;

-- Internal helper and trigger functions: not callable through the API.
revoke execute on function
  public._require_shop_user(public.app_role[]),
  public.handle_new_user(),
  public.handle_user_email_change(),
  public.apply_inventory_movement(),
  public.guard_profile_update(),
  public.guard_shop_update(),
  public.guard_product_stock(),
  public.guard_product_initial_stock(),
  public.set_updated_at()
from authenticated;

-- Server-side code using the secret key keeps full access.
grant execute on all functions in schema public to service_role;
