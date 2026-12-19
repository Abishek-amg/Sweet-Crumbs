# Sweet Crumbs — Artisanal Bakery & Table Booking

## Overview
**Sweet Crumbs** is a full-stack, mobile-responsive bakery and café web application where visitors can browse the daily menu, sign up or log in, reserve a table online, and track their reservations, while administrators manage bookings and menu items from a dedicated dashboard.

- **Name:** Sweet Crumbs
- **Theme:** Warm artisanal bakery & café palette — soft cream (`#FDF8F3`), espresso brown (`#3B2314`), and golden crust (`#C87D32`) with responsive cards and mobile-first navigation.
- **Purpose:** Streamline table reservations and daily menu management for a neighborhood bakery with role-based access control (`customer` and `admin`) and database-enforced security.

---

## Key Features
- **Home (`/`):** Hero banner, bakery highlights, hours, and quick navigation.
- **Daily Menu (`/menu`):** Live menu loaded from the database with category filtering (`All`, `Pastries`, `Breads`, `Cakes`, `Drinks`) and image fallbacks.
- **Authentication (`/signup`, `/login`):** Email/password authentication; every new sign-up is automatically assigned the `customer` role.
- **Table Booking (`/book`):** Authenticated booking form with client & database validation (blocks past dates, closed Mondays, and invalid guest counts) and duplicate-submission protection (`idempotency_key` + unique slot constraints).
- **My Bookings (`/my-bookings`):** Customers view only their own reservations and live status (`pending`, `confirmed`, `cancelled`).
- **Admin Dashboard (`/admin`, `/admin/bookings`, `/admin/menu`):** Admin-only views to inspect all bookings (including past dates), confirm/cancel/delete reservations, and add/edit/delete menu items.

---

## Tech Stack

### Frontend
- **Next.js 16.5.2 (App Router, Turbopack)** & **React 19** with **TypeScript**
- **Tailwind CSS v4** for responsive styling across desktop and mobile viewports
- **Lucide React** for UI icons
- **`@supabase/ssr` & `@supabase/supabase-js`** for browser-side queries and auth state

### Backend (Server, Auth & API)
- **Next.js Server Components & Proxy (`src/proxy.ts` + `src/lib/supabase/middleware.ts`):** Server-side session reading, route protection (`/book`, `/my-bookings`, `/admin*`), and role-based redirects.
- **Supabase Auth:** JWT-based email/password authentication and session cookies.
- **Supabase Data API (PostgREST):** Auto-generated REST endpoints protected by Row Level Security (RLS).

### DBMS (Database Management System)
- **PostgreSQL (hosted on Supabase):**
  - **Tables:** `profiles`, `menu_items`, `bookings` (defined in [supabase/schema.sql](supabase/schema.sql)).
  - **Security & Integrity:** Row Level Security (RLS) policies, `is_admin()` (`SECURITY DEFINER`) helper, `handle_new_user()` trigger (assigns `'customer'` on sign-up), `validate_booking_date()` trigger, `CHECK` constraints, and `UNIQUE` idempotency constraints.

---

## Local Setup & Commands

1. **Database:** Run [supabase/schema.sql](supabase/schema.sql) in the **Supabase SQL Editor**.
2. **Environment:** Copy `.env.example` to `.env.local` and set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
3. **Install & Run:**
   ```bash
   npm install
   npm run dev
   ```
4. **Build & Test:**
   ```bash
   npm run lint
   npm run build
   npx playwright test
   ```
