# Database

Run the files in `migrations/` in order, then `seed.sql` for the demo products. If a migration reports that something "already exists", it has been run before.

Changes you make in Supabase appear on the website within a minute or two.

## Tables

| Table | Contents |
| --- | --- |
| `store_settings` | One row: delivery fee, free delivery amount, contact details, social links |
| `categories` | Categories. `parent_id` empty means a main category; otherwise it is a sub-category |
| `products` | Name, texts, price, old price, specifications |
| `product_images` | Photos of a product, in `sort_order` |
| `product_variants` | What is sold: size or colour, SKU and stock |
| `orders`, `order_items` | Customer orders |
| `contact_messages` | Messages from the contact page |

## Add a category

In **Table Editor > categories > Insert row**, fill in `name`, `slug` (`kids-toys`: small letters, numbers and dashes) and `sort_order`. For a sub-category, choose the parent in `parent_id`. Menus, filters, the home page and the sitemap update by themselves.

## Add a product

Until the admin panel is ready, change the values below and run it in the SQL Editor:

```sql
with product as (
  insert into products (category_id, name, slug, short_description, price, compare_at_price)
  select id, 'Cotton Kurta', 'cotton-kurta', 'Soft cotton for summer.', 2500, 3200
  from categories where slug = 'mens-shirts'
  returning id
),
photos as (
  insert into product_images (product_id, url, sort_order)
  select id, 'https://YOUR-PROJECT.supabase.co/storage/v1/object/public/products/kurta.jpg', 1
  from product
)
insert into product_variants (product_id, options, stock, sort_order)
select id, options::jsonb, stock, sort_order
from product, (values
  ('{"Size": "M"}', 10, 1),
  ('{"Size": "L"}', 8, 2)
) as v (options, stock, sort_order);
```

- Use `null` for `compare_at_price` when the product is not on sale.
- For a product without sizes or colours, use one variant line: `('{}', 10, 1)`. Every product needs at least one, because stock is kept there.
- Set `is_featured` to true to show a product at the top of the home page.
- Set `is_active` to false to hide a product without deleting it.
- For photos, create a **public** bucket named `products` under **Storage**, upload the photo and copy its URL.

## Handle an order

New orders are in the `orders` table with the status `pending`. Change `status` to `confirmed`, `shipped`, `delivered` or `cancelled`; the customer sees it on the tracking page. Cancelling does not put stock back, so raise `stock` in `product_variants` yourself.

## Permissions

Visitors can read active products, categories and settings. They cannot read orders or messages. Orders are created by the `place_order` function, which checks stock and calculates every price itself.

## Change the database later

Add a new file to `migrations/` with a later number. Do not edit a file that has already been run in Supabase.
