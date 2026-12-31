# Database

For a new project, run `setup.sql`, then `seed.sql` for the demo content. `setup.sql` is all files of `migrations/` joined together, and refuses to run on a database that is already set up. `npm run db:check` tells you whether everything is in place.

Everyday work happens in the admin panel. Changes you make directly in Supabase also appear on the website, within a minute or two.

## Tables

| Table | Contents |
| --- | --- |
| `store_settings` | One row: delivery fee, contact details, top bar messages, ways to pay, delivery days, end of the sale, low stock limit |
| `categories` | `parent_id` empty means a main category; otherwise it is a sub-category |
| `products` | Name, texts, price, old price, specifications |
| `product_images` | Photos of a product, in `sort_order` |
| `product_variants` | What is sold: size or colour, SKU and stock |
| `orders`, `order_items` | Customer orders with payment, courier and tracking number. `channel` is `whatsapp` when the customer sent it there, `phone` when you entered it |
| `product_costs`, `variant_costs` | What you pay for a product. Closed to visitors, which is why it is not in `products`. A trigger copies it to `order_items.unit_cost` with every sale |
| `order_events` | When each order changed its status or payment. Written by a trigger |
| `stock_requests` | Customers waiting for a sold-out variant |
| `coupons`, `popups`, `banners` | Marketing content |
| `reviews` | Visible after approval |
| `subscribers`, `contact_messages` | Newsletter addresses and messages |
| `catalog_version` | A number that rises with every visible change, so open pages know when to refresh |
| `admin_login_failures` | Wrong passwords of the last minutes, to slow down guessing |

Uploaded photos are in the public storage bucket `media`.

## Permissions

The website never touches tables directly. It calls functions:

- Visitors can call only the functions listed at the end of `20261231000600_admin_functions.sql`, `mark_whatsapp_order`, and `cancel_order`, `get_best_sellers`, `get_latest_reviews` and `request_stock` from file 800. They read visible content and create orders, reviews, messages and sign-ups. `place_order` checks stock, coupon and prices itself.
- Functions whose names start with `admin_` work only with the secret key, which only the server has.

A new function is closed to visitors only if its migration says so. Add this line for each one, and grant it to `anon` when visitors need it:

```sql
revoke execute on function public.my_function(text) from public, anon, authenticated;
grant execute on function public.my_function(text) to service_role;
```

## Orders

Cancel orders in the admin panel, not in the table editor. The panel puts the pieces and the coupon back; the table editor does not.

## Change the database later

Add a new file to `migrations/` with a later number. Do not edit a file that has already been run in Supabase. Then run `npm run db:bundle`, so `setup.sql` stays complete.
