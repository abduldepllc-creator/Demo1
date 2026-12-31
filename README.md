# K&K Traders

The online store of K&K Traders, Lahore. Built with Next.js, TypeScript, Tailwind CSS and Supabase.

This version contains the customer side: catalogue, search, cart, wishlist, checkout with cash on delivery and order tracking. The admin panel is the next phase.

## Run it on a new computer

You need [Node.js](https://nodejs.org) 22.18 or newer.

```bash
git clone https://github.com/abduldepllc-creator/Demo1.git
cd Demo1
npm install
npm run dev
```

Open http://localhost:3000. Without any settings, the website uses a built-in test database with demo products. The first start takes a few seconds longer while it is created.

## Connect Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run these files one at a time, in this order. Copy the whole file, paste it and press **Run**.
   1. `supabase/migrations/20261231000100_schema.sql`
   2. `supabase/migrations/20261231000200_security.sql`
   3. `supabase/migrations/20261231000300_functions.sql`
   4. `supabase/seed.sql` (demo products, optional)
3. Copy `.env.example` to a new file named `.env.local`.
4. Fill in the project URL and the **publishable** key from your Supabase project settings. Never put the secret or `service_role` key in this project.
5. Stop the website with Ctrl+C and start it again with `npm run dev`.

More about the database: [supabase/README.md](supabase/README.md).

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start for development |
| `npm run build`, then `npm start` | Build and run the fast production version |
| `npm test` | Run the real migrations in a temporary database and test orders, stock, search and permissions |
| `npm run lint`, `npm run typecheck` | Check the code |
| `npm run db:reset` | Delete the local test database. Stop the website first. |

## Folders

```
supabase/
  migrations/        Tables, permissions and functions, run in order
  seed.sql           Demo categories and products
  remove_demo_data.sql
src/
  app/
    (store)/         Customer pages: home, products, category, product, cart, checkout...
    api/search/      Search suggestions
  actions/           Server actions: place order, track order, contact, cart refresh
  components/        One folder per area: layout, home, catalog, product, cart, checkout...
  config/site.ts     Shop name, address of the website, menus
  content/           Text of the help and policy pages
  lib/
    db/              Connection to Supabase or the local test database
    data/            All database reads and writes used by pages
    validation.ts    Form rules
  stores/            Cart and wishlist, saved in the browser
  types/             Shared types
public/images/       Logo and demo product photos
tests/               Database tests
```

## Put it online

On [Vercel](https://vercel.com), import the repository and add these environment variables:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `NEXT_PUBLIC_SITE_URL`, the final address, such as `https://example.com`

## Before you open the shop

- Add your phone, WhatsApp number, email and address to the `store_settings` table. They stay hidden until you do.
- Check the delivery fee and the free delivery amount in the same table.
- Read and correct the policy texts in `src/content/info-pages.ts`. Delivery times and the 7-day exchange are drafts. "7-day exchange" also appears in `src/components/home/service-strip.tsx` and on the product page.
- Replace the demo products. The demo photos come from [DummyJSON](https://dummyjson.com) and are placeholders; some show other companies' brands, so do not sell with them.
