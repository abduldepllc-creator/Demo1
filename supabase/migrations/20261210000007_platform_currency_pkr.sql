-- =============================================================================
-- 007 · One platform currency: Pakistani rupees (PKR)
--
-- Every shop on the platform sells in PKR. The app no longer offers a currency
-- choice; this makes the database enforce the same rule, so no shop row can
-- ever hold another currency (e.g. from a direct SQL edit or an old client).
--
-- Only the currency CODE changes. Stored amounts are not converted.
-- Safe to run on a database that already has shops.
-- =============================================================================

update public.shops set currency = 'PKR' where currency is distinct from 'PKR';

alter table public.shops alter column currency set default 'PKR';

alter table public.shops
  add constraint shops_currency_is_pkr check (currency = 'PKR');
