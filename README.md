# K&K Traders

The online store of K&K Traders, Lahore, with its admin panel. Built with Next.js, TypeScript, Tailwind CSS and Supabase.

**For customers:** catalogue with search and filters, quick view, cart, wishlist, coupons, checkout with cash on delivery, order tracking, reviews, newsletter, popups and recently viewed products.

**For the owner:** an admin panel for orders, products with photo upload, categories, stock, customers, popups, banners, coupons, reviews, messages and settings. Changes reach open pages of the website within about 10 seconds.

## Run it on a new computer

You need [Node.js](https://nodejs.org) 22.18 or newer.

```bash
git clone https://github.com/abduldepllc-creator/Demo1.git
cd Demo1
npm install
```

Copy `.env.example` to a new file named `.env.local`, then start:

```bash
npm run dev
```

- Website: http://localhost:3000
- Admin panel: http://localhost:3000/admin-kktraders-pakistan

Until you connect Supabase, the website uses a built-in test database with demo products, stored in the folder `.local-db`. The first start takes a few seconds longer while it is created.

## Admin login

The username and password are in `.env.local`:

```
ADMIN_USERNAME=admin
ADMIN_PASSWORD=admin
```

`admin` / `admin` is only for testing on your own computer. This repository is public, so everyone can read this page. On Vercel the admin panel stays locked until `ADMIN_PASSWORD` has at least 10 characters and `ADMIN_SESSION_SECRET` is a long random text. If you host it anywhere else, change both yourself before going online.

To create a random text for `ADMIN_SESSION_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Restart the website after changing `.env.local`. After 10 wrong passwords, the login pauses for 15 minutes.

## What the admin panel does

| Tab | What you can do |
| --- | --- |
| Dashboard | Sales, orders, best sellers and low stock for 7, 30 or 90 days |
| Orders | Search, change the status, edit the address, add a private note, print, WhatsApp the customer, download for Excel. New orders announce themselves |
| Customers | Everyone who ordered, with number of orders and amount spent |
| Products | Add, edit, hide and delete. Upload up to 12 photos, sort them, add sizes and colours with their own stock and price |
| Categories | Main categories and sub-categories, to any depth |
| Inventory | Add or take pieces, see what runs low |
| Popups | Message, coupon or email sign-up. Choose where, when and how often it appears, with a live preview |
| Banners | The slides at the top of the home page |
| Coupons | Percent or rupees off, minimum order, limits and dates |
| Subscribers | Newsletter addresses, download for Excel |
| Reviews | Approve, hide, reply, delete |
| Messages | From the contact page |
| Settings | Delivery fee, contact details, top bar messages, social links |

Cancelling an order puts its pieces back into stock.

## Connect Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run these files one at a time, in this order. Copy the whole file, paste it and press **Run**.
   1. `supabase/migrations/20261231000100_schema.sql`
   2. `supabase/migrations/20261231000200_security.sql`
   3. `supabase/migrations/20261231000300_functions.sql`
   4. `supabase/migrations/20261231000400_admin_tables.sql`
   5. `supabase/migrations/20261231000500_store_functions.sql`
   6. `supabase/migrations/20261231000600_admin_functions.sql`
   7. `supabase/seed.sql` (demo products, coupon, banners and popups; optional)
3. In **Project Settings > API Keys**, copy these into `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`: the project URL
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: the publishable key
   - `SUPABASE_SECRET_KEY`: the secret key. The admin panel needs it.
4. Stop the website with Ctrl+C and start it again.

If you ran files 1 to 3 earlier, run only files 4 to 6 and then the seed again.

The secret key gives full access to the database. Keep it in `.env.local` and in your hosting settings. Never put it in the code, and never give it a name that starts with `NEXT_PUBLIC_`.

Photos you upload go to the storage bucket `media`, which file 4 creates. More about the database: [supabase/README.md](supabase/README.md).

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start for development |
| `npm run build`, then `npm start` | Build and run the fast production version |
| `npm test` | Run the real migrations in a temporary database and test orders, stock, coupons, admin functions and permissions |
| `npm run lint`, `npm run typecheck` | Check the code |
| `npm run db:reset` | Delete the local test database and the photos uploaded to it. Stop the website first. |

After you edit a file in `supabase/`, the local test database is rebuilt at the next start and local orders are lost.

## Folders

```
supabase/
  migrations/          Tables, permissions and functions, run in order
  seed.sql             Demo content
  remove_demo_data.sql
src/
  app/
    (store)/           Customer pages
    admin-kktraders-pakistan/
      login/           Admin login
      (panel)/         One folder per admin tab
    api/admin/         Photo upload, new-order check, Excel download
    api/version/       Tells open pages that something changed
  actions/             Server actions; admin.ts holds every admin change
  components/          One folder per area: home, product, cart, popups, admin...
  config/              Shop name, menus, admin address
  content/             Text of the help and policy pages
  lib/
    auth.ts            Admin login and session
    storage.ts         Uploaded photos
    db/                Connection to Supabase or the local test database
    data/              All database reads and writes used by pages
  stores/              Cart, wishlist and viewed products, saved in the browser
  types/               Shared types
public/images/         Logo and demo product photos
tests/                 Database tests
```

Every admin page and action reaches the database through `callAdmin` in `src/lib/data/admin.ts`, which checks the login first. Use it for new admin features too.

To move the admin panel to another address, rename its folder in `src/app` and change `src/config/admin.ts` and `src/proxy.ts`.

## Put it online

On [Vercel](https://vercel.com), import the repository and add these environment variables:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SECRET_KEY`
- `ADMIN_USERNAME`, `ADMIN_PASSWORD` (at least 10 characters) and `ADMIN_SESSION_SECRET`
- `NEXT_PUBLIC_SITE_URL`, the final address, such as `https://example.com`

## Before you open the shop

- Change the admin password.
- Add your phone, WhatsApp number, email and address in **Settings**. They stay hidden until you do.
- Check the delivery fee, the free delivery amount and the coupon `WELCOME10`.
- Read and correct the policy texts in `src/content/info-pages.ts`. Delivery times and the 7-day exchange are drafts. The exchange promise also appears in the top bar messages, in `src/components/home/service-strip.tsx` and on the product page.
- Replace the demo products. The demo photos come from [DummyJSON](https://dummyjson.com) and are placeholders; some show other companies' brands, so do not sell with them. `supabase/remove_demo_data.sql` removes the demo content.
