# K&K Traders

The online store of K&K Traders, Lahore, with its admin panel. Built with Next.js, TypeScript, Tailwind CSS and Supabase.

Customers shop without an account. You run everything from the admin panel, and both sides stay in step by themselves: a change in the panel reaches open pages of the website in about 3 seconds, and a new order reaches the open panel just as fast.

## What customers can do

- **Find products:** search with suggestions, categories and sub-categories, filters for price, stock and sale, sorting by newest, best selling, top rated or price, best sellers, recently viewed
- **Look closely:** several photos with zoom, swipe and a full-screen view, sizes and colours with their own stock, quick view, reviews from other customers, expected delivery dates
- **Buy:** cart, wishlist, discount codes, free delivery progress, "Buy now", checkout in one page that remembers the address on that device
- **Pay:** cash on delivery, bank transfer, Easypaisa or JazzCash
- **Order on WhatsApp:** from a product, the cart or the checkout
- **Follow the order:** a live order page with the time of every step, courier and tracking number, their earlier orders on the same device, cancelling until you confirm, "Order again"
- **Hear from you:** "Tell me when it is back" for sold-out products, newsletter, popups, sale countdown, contact form and help pages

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
| Orders | Search, change the status, mark as paid, add courier and tracking number, edit the address, add a private note, see the history, print, WhatsApp the customer, download for Excel. **New order** enters an order taken by phone. New and cancelled orders announce themselves |
| Profit | What is left after product costs, discounts and couriers, per day and per product, for 7 days up to a year. Download for Excel |
| Customers | Everyone who ordered, with number of orders and amount spent |
| Products | Add, edit, hide and delete. Upload up to 12 photos, sort them, add sizes and colours with their own stock and price |
| Categories | Main categories and sub-categories, to any depth |
| Inventory | Add or take pieces, see what runs low |
| Stock requests | Customers waiting for a sold-out product. When it is back, tell them on WhatsApp with one click |
| Popups | Message, coupon or email sign-up. Choose where, when and how often it appears, with a live preview |
| Banners | The slides at the top of the home page |
| Coupons | Percent or rupees off, minimum order, limits and dates |
| Subscribers | Newsletter addresses, download for Excel |
| Reviews | Approve, hide, reply, delete |
| Messages | From the contact page |
| Settings | Delivery fee and days, ways to pay, sale countdown, contact details, top bar messages, social links, low stock limit |

Cancelling an order puts its pieces and its discount code back.

## Profit

Enter the **Cost price** of a product, what you pay for one piece, on its page or in the list at the bottom of the **Profit** tab. Variants can have their own cost. Customers never see any of it.

```
profit = products sold - discount codes - cost of the products + delivery fees - courier charges
```

- Every sale remembers the cost of its day. A new purchase price changes only later sales.
- Sales from before you entered a cost get it when you do. Until then they are left out of the profit and the page tells you how many there are.
- Enter what the courier charged in the order, under **Courier charged you**. Left empty, it counts as the same as the customer's delivery fee.
- Cancelled orders are not sales. If the parcel came back and you still paid the courier, enter the charge: it counts as a loss.
- Rent, wages, packing and advertising are not included.

## Ways to pay

Cash on delivery is on from the start. To accept transfers, open **Settings > Ways to pay** and fill in your bank account, Easypaisa or JazzCash details. Each method appears at checkout once its field is filled in, and disappears when you empty it.

The website does not take the money itself. After ordering, the customer sees your account and the amount, sends the money and can send you the screenshot on WhatsApp. When the money has arrived, open the order and press **Mark as paid**; the customer sees it at once. Cash orders become paid when you mark them as delivered.

## How the two sides stay in step

| You do this | Customers with an open page see it |
| --- | --- |
| Change a product, price, photo, category, banner, popup or setting | In about 3 seconds |
| Change stock, or something sells out | In about 3 seconds |
| Approve a review | In about 3 seconds |
| Change an order's status, payment or tracking number | In about 5 seconds, on their order page |

In the other direction, new orders, cancellations, reviews, messages and stock requests appear in the open admin panel in about 3 seconds. Pages ask less often while nobody uses them and stop in hidden tabs. Pages with a large form, such as a product or the settings, do not change while you are typing.

## Orders on WhatsApp

Open **Settings** in the admin panel and enter your WhatsApp number, such as 0300 1234567. The green **Order on WhatsApp** buttons then appear by themselves:

- **On a product, in the quick view and in the cart:** WhatsApp opens with the products, sizes, quantities and the total in rupees already written. The customer adds a name and address and presses send. These orders exist only in WhatsApp, so enter them with **Orders > New order** to keep the stock right.
- **At checkout:** the order is saved first, so the stock is correct and it appears under **Orders** with a WhatsApp mark. The customer then sends it to you with one tap.

Leave the number empty to hide the buttons. All prices are in Pakistani rupees.

## Connect Supabase

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor**, paste the whole file `supabase/setup.sql` and press **Run**. This creates everything. If Supabase asks to confirm, confirm it: the project is new, so there is nothing to lose. If anything fails, nothing is changed.
3. Do the same with `supabase/seed.sql` for the demo products, coupon, banners and popups. Leave it out if you want to start empty.
4. In **Project Settings > API Keys**, copy these into `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`: the project URL
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: the publishable key
   - `SUPABASE_SECRET_KEY`: the secret key. The admin panel needs it.
5. Check the connection. It tells you exactly what is wrong, if anything:

   ```bash
   npm run db:check
   ```

6. Stop the website with Ctrl+C and start it again.

**Already have an older version of this database?** Do not run `setup.sql`. Run only the files in `supabase/migrations` that you have not run yet, in order. The newest is `20261231000900_profit.sql`.

The secret key gives full access to the database. Keep it in `.env.local` and in your hosting settings. Never put it in the code, and never give it a name that starts with `NEXT_PUBLIC_`.

Photos you upload go to the storage bucket `media`, which `setup.sql` creates. More about the database: [supabase/README.md](supabase/README.md).

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start for development |
| `npm run build`, then `npm start` | Build and run the fast production version |
| `npm test` | Run the real migrations in a temporary database and test orders, stock, coupons, admin functions and permissions |
| `npm run lint`, `npm run typecheck` | Check the code |
| `npm run db:check` | Test the connection to Supabase |
| `npm run db:bundle` | Rebuild `supabase/setup.sql` after adding a migration |
| `npm run db:reset` | Delete the local test database and the photos uploaded to it. Stop the website first. |

After you edit a file in `supabase/`, the local test database is rebuilt at the next start and local orders are lost.

## Folders

```
supabase/
  setup.sql            Everything in one file, for a new project
  migrations/          The same in steps: tables, permissions and functions
  seed.sql             Demo content
  remove_demo_data.sql
src/
  app/
    (store)/           Customer pages
    admin-kktraders-pakistan/
      login/           Admin login
      (panel)/         One folder per admin tab
    api/admin/         Photo upload, news for the open panel, Excel download
    api/order/         The state of one order, for the live order page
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
  stores/              Cart, wishlist, own orders and viewed products, saved in the browser
  types/               Shared types
public/images/         Logo and demo product photos
scripts/               Supabase check and setup.sql builder
tests/                 Database tests
```

Every admin page and action reaches the database through `callAdmin` in `src/lib/data/admin.ts`, which checks the login first. Use it for new admin features too.

Shop pages are prepared in advance and served from a cache, which is why they are fast. Every admin change clears it. `lib/poll.ts` decides how often open pages ask for news.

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
- Add your phone, WhatsApp number (it switches on WhatsApp orders), email and address in **Settings**. They stay hidden until you do.
- Check the delivery fee and days, the free delivery amount, the ways to pay and the coupon `WELCOME10`.
- Correct the top bar messages in **Settings** if you switch cash on delivery off.
- Read and correct the policy texts in `src/content/info-pages.ts`. The 7-day exchange is a draft; delivery times and ways to pay follow your **Settings**. The exchange promise also appears in the top bar messages, in `src/components/home/service-strip.tsx` and on the product page.
- Replace the demo products. The demo photos come from [DummyJSON](https://dummyjson.com) and are placeholders; some show other companies' brands, so do not sell with them. `supabase/remove_demo_data.sql` removes the demo content.

## Not included

- **Card payments.** They need a contract with a payment company such as PayFast or Safepay.
- **Automatic emails and SMS.** They need a paid sending service. Until then, the admin panel opens WhatsApp messages that are already written.
- **Customer accounts.** Customers follow orders with their order link, or with order number and phone number.
