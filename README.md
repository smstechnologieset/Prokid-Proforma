# ProKidTek Proforma System

A web application that replaces ProKidTek's manual Word-on-letterhead proforma workflow. Staff create
VAT-correct proforma invoices from a device catalog, send them, track whether a purchase order (PO) came
back, and clients log in to a portal that only shows their own company's proformas.

## Features

- **Letterhead-accurate PDFs** rendered server-side with `@react-pdf/renderer` (pure JavaScript, no
  Chromium, cPanel-friendly). Orange header band, ProKidTek logo, vertical brand strip (Acer, Canon, HP,
  Intel, Lenovo, Sony, Dell), 5-column item table, totals block, bullet terms, signature and paginated footer.
- **Automatic references** in the `PRO-KID/91981` format. The starting number is set once in Settings;
  each new draft increments it. Admins can renumber drafts; sent proformas are locked. Manual overrides are
  written to the activity log.
- **Catalog + one-off lines.** Search the catalog to add a device with its specs and price, or type a
  custom line. Specs are structured fields that generate the printed spec block and remain editable.
- **VAT per proforma.** Choose "add 15% VAT" or "prices include 15% VAT"; the PDF wording, subtotal and
  VAT amounts adapt automatically.
- **Tiered bulk discounts.** Per-line quantity tiers apply automatically. A line discount or a
  whole-proforma percentage/amount discount can override them.
- **Outcome tracking.** `DRAFT → SENT → VIEWED → PO_RECEIVED → COMPLETED`, plus `NO_PO` with a reason and
  note, `CANCELLED` and `EXPIRED`. Every step is recorded on the proforma timeline.
- **Customers and portal users.** Proformas belong to a customer. Staff manage customers and contacts;
  clients only see their own company's proformas and PDFs. Opening a sent proforma's PDF in the portal marks
  it `VIEWED`.
- **Dashboards, reports and CSV export.** Quoted value, POs received, conversion, win/loss reasons, top
  customers, salesperson performance and a date range filter.
- **Roles.** `ADMIN` (settings, staff accounts, renumbering), `SALES` (create/manage proformas, customers,
  catalog) and `CLIENT` (portal only).
- **Snapshots.** Each proforma stores company and customer snapshots, so a reprinted old proforma never
  changes when Settings or customer details are edited later.

## Stack

- Next.js 15 (App Router, React 19, TypeScript)
- Tailwind CSS
- Prisma ORM (MySQL in production, SQLite for local development)
- Custom JWT session cookie (`pk_session`, `jose`, 7 days) with `bcryptjs` password hashing
- `@react-pdf/renderer` for PDFs, `nodemailer` for optional SMTP delivery

## Local development

```bash
npm install
cp .env.example .env        # then edit values
npm run setup               # db:sync -> db:push -> db:seed
npm run dev                 # http://localhost:3000
```

`npm run setup` creates the SQLite database at `prisma/dev.db`, seeds company settings, brands,
categories, five sample products and an admin user.

Default admin (seeded, change before production):

```
Email:    admin@prokidtek.com
Password: Admin@1234
```

### Database workflow

`prisma/schema.prisma` is the canonical schema and is provider-neutral (no enums, no `@db.*` attributes).
`npm run db:sync` writes `prisma/schema.active.prisma` for the provider named by `DB_PROVIDER`
(`sqlite` or `mysql`). That generated file is gitignored.

```bash
npm run db:sync     # regenerate prisma/schema.active.prisma from DB_PROVIDER
npm run db:push     # push schema to the database
npm run db:seed     # seed defaults (idempotent)
npm run db:studio   # browse data
```

Never edit `prisma/schema.active.prisma`; edit `prisma/schema.prisma` and re-run `db:sync`.

### Environment

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | `file:./dev.db` locally, `mysql://USER:PASS@HOST:3306/DB` in production |
| `DB_PROVIDER` | `sqlite` or `mysql` |
| `AUTH_SECRET` | Long random string used to sign session cookies |
| `APP_URL` | Public base URL, used in invite and proforma emails |
| `CRON_SECRET` | Token for the expiry cron endpoint |
| `ADMIN_EMAIL` / `ADMIN_NAME` / `ADMIN_PASSWORD` | First admin created by the seed |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_SECURE` / `SMTP_USER` / `SMTP_PASS` | Optional cPanel mailbox for sending |
| `SMTP_FROM` | From address (defaults to `SMTP_USER`) |

If SMTP is blank, email is disabled. Staff can still download the PDF and use **Mark as sent**, and
client invite links are shown in the UI so they can be shared manually.

## Client portal

Staff add a portal contact from a customer's page. The server creates a one-time invite link; if SMTP is
configured it is emailed, otherwise the link is displayed to copy and share. The client sets a password at
`/accept-invite?token=...` and lands on `/portal`.

Portal users see only proformas whose `customerId` matches their account. The PDF route enforces the same
check.

## Expiring proformas

Open proformas (`SENT`/`VIEWED`) past their validity date become `EXPIRED`. Schedule the endpoint daily:

```
curl -s "https://your-domain.example/api/cron/expire?token=YOUR_CRON_SECRET"
```

## Production deployment (cPanel)

1. **Create the database.** In cPanel → MySQL Databases, create a database and user, and grant all
   privileges. Use the generated names in `DATABASE_URL`.
2. **Upload the project.** Clone or upload the repository outside `public_html` (for example
   `~/proforma`). Do not upload `node_modules`, `.next` or `prisma/dev.db`.
3. **Create the Node.js app.** In cPanel → Setup Node.js App:
   - Application mode: `production`
   - Application root: the folder you uploaded to
   - Application URL: the domain/subdomain
   - Application startup file: `server.js` (included; a tiny Next.js custom server that respects Passenger's `PORT`)
   - Node version: 20 or 22
4. **Set environment variables** in the Node.js app UI: the production values from the table
   above, with `DB_PROVIDER="mysql"` and the MySQL `DATABASE_URL`.
   Also create a `.env` file in the app root with at least these lines, because cPanel only
   injects the UI variables into the running app, not into the terminal used for the commands below:

   ```bash
   DB_PROVIDER="mysql"
   DATABASE_URL="mysql://USER:PASSWORD@127.0.0.1:3306/DATABASE"
   TOKIO_WORKER_THREADS="2"
   ADMIN_EMAIL="admin@example.com"
   ADMIN_NAME="System Administrator"
   ADMIN_PASSWORD="choose-a-strong-password"
   ```

   The seed runs in the terminal, so it reads the admin values from `.env`. URL-encode special
   characters in the password (`?` → `%3F`, `@` → `%40`, `#` → `%23`, `,` → `%2C`).
5. **Install and build** from the app's terminal (or the cPanel "Run NPM Install" button):

   ```bash
   npm ci --include=dev
   npm run setup      # db:sync, db:push, db:seed
   npm run build
   ```

   `npm run build` runs `prisma generate` against `prisma/schema.active.prisma` first.

   **On shared cPanel/CloudLinux accounts**, stop the app in the Node.js UI first and cap Node's
   helper threads, otherwise the seed can panic with `timer has gone away` and the build can fail
   with `spawn ... EAGAIN`:

   ```bash
   UV_THREADPOOL_SIZE=1 NODE_OPTIONS=--v8-pool-size=1 npm run setup:existing-db
   UV_THREADPOOL_SIZE=1 NODE_OPTIONS=--v8-pool-size=1 npm run build
   ```

   **If `db:push` fails with `max_statement_time exceeded`** (common on shared MySQL), import the
   schema with phpMyAdmin instead: select the database → **Import** → upload `prisma/init.sql`
   (regenerate with `npm run db:sql` after schema changes) → **Go**. Then run:

   ```bash
   npm run setup:existing-db    # db:sync, generate, seed (no introspection)
   npm run build
   ```

   The build config caps Next.js at one worker (`experimental.cpus = 1`) because shared accounts
   often reject the extra processes with `spawn ... EAGAIN`. If the build still fails at the
   static-generation step, stop the app in the Node.js UI first, rerun `npm run build`, then start it.
6. **Apply the settings upgrade** (once, for the November 2026 release). In phpMyAdmin, select the
   database → **Import** → upload `prisma/upgrade-2026-11.sql` → **Go**. It adds the purchase-order
   email and phone settings and removes the total from the old default client email template. It is
   safe to run more than once. If the email body was customised, remove `{{total}}` manually in
   **Settings → Email template**.
7. **Restart the app** and open the site. Sign in as the seeded admin and change the password immediately.
8. **Add the cron job** (cPanel → Cron Jobs), daily:

   ```
   curl -s "https://your-domain.example/api/cron/expire?token=YOUR_CRON_SECRET"
   ```

9. **Upload real assets.** Replace `public/prokidtek-logo.png` and `public/brands/*.png` with the highest
   resolution originals. The PDF renders images from `process.cwd()/public`, so the app must run with the
   project root as its working directory.

> The PDF renderer runs on the Node.js runtime and does not need Chromium or Puppeteer, which keeps it
> compatible with shared cPanel hosting.

## Project structure

```
prisma/schema.prisma            canonical database schema
prisma/seed.ts                  default settings, admin, brands, categories, sample products
scripts/sync-schema.mjs         provider switch (writes schema.active.prisma)
scripts/dev-token.mjs           QA helper: mint a session cookie for local PDF checks
scripts/pdf-to-png.mjs          QA helper: rasterize PDFs for visual review
scripts/sample-data.ts          Dev helper: create a demo customer and proforma (JSI / PRO-KID/91981)
src/app/(staff)/                dashboard, proformas, customers, catalog, reports, settings
src/app/(portal)/portal/        client portal
src/app/api/proformas/[id]/pdf  authenticated PDF endpoint
src/app/api/reports/export      CSV export
src/app/api/cron/expire         validity expiry job
src/lib/totals.ts               shared VAT, discount and tier math
src/lib/proforma.ts             numbering, creation transaction, status helpers
src/lib/pdf/                    PDF data loader, letterhead component and renderer
src/actions/                    server actions (auth, proformas, customers, catalog, users, settings)
```

## Notes and assumptions

- Currency is ETB; the interface and PDF are English only.
- The seeded product list is mock data (five devices) until the real list and prices are supplied.
- The brand strip uses Acer, Canon, HP, Intel, Lenovo, Sony and Dell (no Toshiba).
- Deleting a draft leaves a numbering gap by design.
- `prisma/dev.db`, `.env`, `.next`, `node_modules` and the generated Prisma schema are gitignored.
