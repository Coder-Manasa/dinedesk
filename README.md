# DineDesk — Saffron & Tandoor
demo link: https://dinedesk-six.vercel.app

A full-stack restaurant ordering, table reservation, floor plan management, and kitchen display platform connecting diners, kitchen staff, and administrators in one cohesive application.

Built with **React + Vite**, **Tailwind CSS v4**, **Node.js + Express**, **PostgreSQL (Drizzle ORM)**, and **Firebase Authentication**.

---

## Featured Menu Gallery

All dish photography below is bundled directly in the live application (`src/assets/images/`):

| Tandoori Paneer Tikka | Lucknowi Galouti Kebab | Old Delhi Butter Chicken |
| :---: | :---: | :---: |
| ![Tandoori Paneer Tikka](src/assets/images/dish_paneer_tikka_1798488318935.jpg) | ![Lucknowi Galouti Kebab](src/assets/images/dish_galouti_kebab_1798488319170.jpg) | ![Old Delhi Butter Chicken](src/assets/images/dish_butter_chicken_1798488319376.jpg) |
| **₹380** · Pure Veg · Tandoor & Grill | **₹460** · Chef's Pick · Tandoor & Grill | **₹540** · Gluten-Free · Curry & Handi |

| Malabar Coconut Fish Curry | Hyderabadi Mutton Dum Biryani | Warm Saffron Gulab Jamun |
| :---: | :---: | :---: |
| ![Malabar Coconut Fish Curry](src/assets/images/dish_malabar_fish_1798488320041.jpg) | ![Hyderabadi Mutton Dum Biryani](src/assets/images/dish_dum_biryani_1798488319965.jpg) | ![Warm Saffron Gulab Jamun](src/assets/images/dish_gulab_jamun_1798488321708.jpg) |
| **₹620** · Gluten-Free · Curry & Handi | **₹680** · Chef's Pick · Curry & Handi | **₹240** · Pure Veg · Mithai |

---

## Application Screens

> To add live browser screenshots after deploying to Vercel/Render, capture your screens and drop them in `docs/screenshots/` (e.g., `menu.png`, `kitchen.png`, `floor-plan.png`, `analytics.png`).

| Screen | Audience | Capabilities |
| :--- | :--- | :--- |
| **Customer Menu & Online Ordering** | Guests (Desktop & Mobile) | Category & dietary filtering, search, spice/prep tags, persistent cart, Dine-In / Pickup / Delivery mode, GST & tip calculation, kitchen notes |
| **Table Reservation Booking** | Guests | Party size selector, date & time slots, Courtyard / Main Dining / Tandoor Counter zones, instant booking confirmation |
| **Order Status Tracking** | Guests | Live ticket timeline from order fired to plating and served, with station breakdown and estimated times |
| **Split Check & Payment** | Guests | Pay full check, split evenly, or split by selected items via UPI or card |
| **Order History & Receipts** | Guests | Past GST-itemized invoices with one-click reorder back into the active cart |
| **Kitchen Order Display System (KDS)** | Kitchen Staff | Live tickets filterable by station (*Tandoor & Grill*, *Curry & Handi*, *Mithai*), item-ready checklists, prep start, bump & recall actions |
| **Floor Plan & Table Management** | Admin / Host | Table grid grouped by dining zone with statuses (*Available*, *Occupied*, *Reserved*, *Check Dropped*, *Rush*) and upcoming arrivals seating |
| **Menu & Pricing Admin** | Admin | Live dish price, spice level, prep time, stock availability toggles, and global GST/tip defaults |
| **Staff & Shift Schedule** | Admin | Dining room and kitchen roster with zone reassignments and *On Shift* / *On Break* status updates |
| **Staff Analytics & Sales Summary** | Admin | Revenue, order volume, average ticket, prep-time KPIs, hourly/weekly/monthly revenue bars, and payment method breakdown |

---

## Architecture

```
Browser (React + Vite + Tailwind CSS v4)
   │
   ├── Auth: Firebase Google Sign-In (RS256 ID Token)
   │
   └── /api/* (proxied via Vercel rewrites in production)
          │
          ▼
   Node.js + Express Server (server.ts)
   ├── Verifies Firebase JWTs via Google public x509 certs
   ├── Validates all request bodies & IDs with Zod
   ├── Recalculates order totals server-side inside SQL transactions
   └── Queries PostgreSQL via Drizzle ORM (parameterized SQL)
          │
          ▼
   PostgreSQL Database (Neon / Supabase / Railway / Render)
   └── Auto-bootstrapped tables & initial seed on server start
```

> **Firestore fallback:** If `DATABASE_URL` is not configured, the Express API responds with `503` on database routes and the frontend gracefully falls back to Firebase Firestore using the hardened rules in `firestore.rules`.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Backend:** Node.js, Express, Zod validation, `tsx` runtime
- **Database:** PostgreSQL (`pg` + Drizzle ORM + Drizzle Kit)
- **Authentication:** Firebase Google Sign-In with server-side RS256 JWT verification
- **Fallback / Rules:** Firebase Firestore with ESLint-checked security rules (`firestore.rules`)
- **Deployment:** Render (`render.yaml`) + Vercel (`vercel.json`)

---

## PostgreSQL Schema (`src/db/schema.ts`)

Tables are created and idempotently seeded on server startup via `src/db/bootstrap.ts`:

| Table | Purpose |
| :--- | :--- |
| `admins` | Trusted administrator UIDs for ops and kitchen management |
| `dishes` | Public menu catalog, prices, spice levels, stations, availability |
| `dining_tables` | Zone layout, seat counts, active tickets, and table status |
| `orders` | Orders & KDS ticket metadata, scoped to `owner_id` and admins |
| `order_items` | Line items linked to `orders(id)` and `dishes(id)` with per-item `ready` state |
| `reservations` | Guest bookings (PII isolated to owner & admins) |
| `staff_members` | Shift schedule, zone assignments, and availability status |
| `billing_settings` | Restaurant currency, GST rate, and default tip rate |

---

## REST API Endpoints (`server.ts`)

| Method & Route | Access | Description |
| :--- | :--- | :--- |
| `GET /api/health` | Public | Server runtime & PostgreSQL readiness check |
| `GET /api/dishes` | Public | List menu catalog |
| `PATCH /api/dishes/:id` | Admin | Update dish price, spice, prep time, description, or stock |
| `GET /api/billing` | Public | Read currency, GST, and default tip rates |
| `PUT /api/billing` | Admin | Update billing defaults |
| `GET /api/tables` | Admin | List dining room tables |
| `PATCH /api/tables/:id` | Admin | Update table status & metadata |
| `GET /api/staff` | Admin | List staff roster & shifts |
| `PATCH /api/staff/:id` | Admin | Update zone or shift status |
| `GET /api/orders` | Signed-in | Own orders for customers; all orders for admins |
| `POST /api/orders` | Signed-in | Create order (totals recomputed server-side from DB prices) |
| `PATCH /api/orders/:id` | Owner / Admin | Owner can complete pending payment; admin manages KDS state |
| `PATCH /api/orders/:id/items/:itemId` | Admin | Toggle kitchen line-item ready status |
| `GET /api/reservations` | Signed-in | Own reservations for customers; all reservations for admins |
| `POST /api/reservations` | Signed-in | Book a table |
| `PATCH /api/reservations/:id` | Owner / Admin | Owner edits unseated details; admin seats & assigns table |
| `POST /api/seed` | Admin | Idempotently seed dishes, tables, staff, and billing |

---

## Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:**
   Copy `.env.example` to `.env` and add your PostgreSQL connection string:
   ```env
   DATABASE_URL=postgresql://user:password@host/dbname?sslmode=require
   ```
3. **(Optional) Push schema via Drizzle Kit:**
   ```bash
   npm run db:push
   ```
   *(The server also runs idempotent `CREATE TABLE IF NOT EXISTS` and catalog seeding automatically when started.)*
4. **Start the full-stack dev server:**
   ```bash
   npm run dev
   ```
   The app and API will both be served on `http://localhost:3000`.

---

## Production Deployment (Render + Vercel)

### 1. Backend on Render (`render.yaml`)
1. Push this repository to GitHub.
2. In **Render**, create **New → Blueprint** (or Web Service) and select this repo.
3. Render automatically runs:
   - Build: `npm install --include=dev && npm run build`
   - Start: `NODE_ENV=production npx tsx server.ts`
   - Health check: `/api/health`
4. Add `DATABASE_URL` in Render's **Environment** settings (e.g., from Neon, Supabase, or Render PostgreSQL).
5. Copy your live backend URL (`https://<your-service>.onrender.com`).

### 2. Frontend on Vercel (`vercel.json`)
1. Replace `https://YOUR-RENDER-SERVICE.onrender.com` inside `vercel.json` with your Render backend URL.
2. Commit and push to GitHub.
3. Import the repository into **Vercel** and deploy — `/api/*` requests proxy cleanly to Render with zero CORS issues.

### 3. Firebase Auth Domains
In **Firebase Console → Authentication → Settings → Authorized domains**, add both your `.vercel.app` and `.onrender.com` hostnames so Google Sign-In works in production.

---

## Security Safeguards

- **Server-side secrets:** `DATABASE_URL` is read only from `process.env`; never exposed to client bundles.
- **Parameterized SQL:** All database access goes through Drizzle ORM with TLS enabled for remote PostgreSQL hosts.
- **Verified authentication & RBAC:** Express routes cryptographically verify Firebase RS256 ID tokens and enforce owner/admin access checks on every protected route.
- **Server-authoritative pricing:** Order subtotals, GST, tips, and grand totals are recomputed from database dish prices inside a SQL transaction.
- **Strict input validation:** All API payloads and path IDs are validated with Zod before touching the database.
- **Hardened Firestore fallback rules:** `firestore.rules` enforce default-deny, verified admin email checks, owner-scoped reads/lists, immutable keys, server timestamps, and terminal payment locks.
