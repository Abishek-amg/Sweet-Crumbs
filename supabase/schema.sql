-- ============================================================================
-- Sweet Crumbs Bakery - Idempotent Supabase Schema, GRANTs, RLS & Seed Data
-- Safe to run on an existing database (even when "Grant API access to new
-- tables automatically" was OFF at project creation).
-- ============================================================================

-- 1. SCHEMA & ROLE GRANTS (RLS still controls row-level access)
GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- 2. PROFILES TABLE (roles: 'customer' | 'admin')
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Helper function to check if current user is admin without infinite RLS recursion
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

-- Users can only read their own profile (or all if admin); nobody can edit roles via API
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

-- Trigger: automatically create a 'customer' profile on every new signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, role)
  VALUES (NEW.id, NEW.email, 'customer')
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- ============================================================================
-- 3. MENU ITEMS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.menu_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  description TEXT NOT NULL DEFAULT '',
  price NUMERIC(10, 2) NOT NULL CHECK (price > 0),
  category TEXT NOT NULL CHECK (category IN ('Pastries', 'Breads', 'Cakes', 'Drinks')),
  image_url TEXT NOT NULL DEFAULT '',
  available BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;

-- Anyone (even logged-out visitors) can read menu items
DROP POLICY IF EXISTS "Anyone can view menu items" ON public.menu_items;
CREATE POLICY "Anyone can view menu items"
  ON public.menu_items FOR SELECT
  USING (TRUE);

-- Only admin can insert, update, or delete menu items
DROP POLICY IF EXISTS "Admins can insert menu items" ON public.menu_items;
CREATE POLICY "Admins can insert menu items"
  ON public.menu_items FOR INSERT
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update menu items" ON public.menu_items;
CREATE POLICY "Admins can update menu items"
  ON public.menu_items FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete menu items" ON public.menu_items;
CREATE POLICY "Admins can delete menu items"
  ON public.menu_items FOR DELETE
  USING (public.is_admin());

-- ============================================================================
-- 4. BOOKINGS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  email TEXT NOT NULL CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone TEXT NOT NULL CHECK (char_length(regexp_replace(phone, '\D', '', 'g')) >= 7),
  booking_date DATE NOT NULL,
  booking_time TIME NOT NULL,
  guests INTEGER NOT NULL CHECK (guests >= 1 AND guests <= 20),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled')),
  idempotency_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT unique_booking_idempotency UNIQUE (user_id, idempotency_key),
  CONSTRAINT unique_user_slot UNIQUE (user_id, booking_date, booking_time)
);

-- The original inline CHECK (booking_date >= CURRENT_DATE) used a
-- non-immutable function, which makes existing rows impossible to update once
-- the booking date passes (e.g. an admin confirming a past booking) and breaks
-- pg_dump/pg_restore. Validate the date only when a booking is inserted or its
-- date is changed instead.
ALTER TABLE public.bookings
  DROP CONSTRAINT IF EXISTS bookings_booking_date_check;

CREATE OR REPLACE FUNCTION public.validate_booking_date()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.booking_date < CURRENT_DATE THEN
    RAISE EXCEPTION 'Booking date cannot be in the past.'
      USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS validate_booking_date ON public.bookings;
CREATE TRIGGER validate_booking_date
  BEFORE INSERT OR UPDATE OF booking_date ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.validate_booking_date();

ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;

-- Customers can view only their own bookings; admins can view all
DROP POLICY IF EXISTS "Customers view own bookings and admins view all" ON public.bookings;
CREATE POLICY "Customers view own bookings and admins view all"
  ON public.bookings FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

-- Logged-in customers can create bookings only for themselves with status 'pending'
DROP POLICY IF EXISTS "Authenticated users can create own bookings" ON public.bookings;
CREATE POLICY "Authenticated users can create own bookings"
  ON public.bookings FOR INSERT
  WITH CHECK (auth.uid() = user_id AND status = 'pending');

-- Only admins can update bookings (e.g., confirm or cancel)
DROP POLICY IF EXISTS "Admins can update bookings" ON public.bookings;
CREATE POLICY "Admins can update bookings"
  ON public.bookings FOR UPDATE
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Only admins can delete bookings
DROP POLICY IF EXISTS "Admins can delete bookings" ON public.bookings;
CREATE POLICY "Admins can delete bookings"
  ON public.bookings FOR DELETE
  USING (public.is_admin());

-- ============================================================================
-- 5. TABLE, SEQUENCE & FUNCTION GRANTS (Required when auto-grant was OFF)
-- ============================================================================
-- Profiles: read-only via API (users cannot insert/update/delete roles)
REVOKE ALL ON public.profiles FROM anon, authenticated;
GRANT SELECT ON public.profiles TO anon, authenticated;

-- Ensure no duplicate profiles exist (keep the newest per email)
DELETE FROM public.profiles
WHERE id NOT IN (
  SELECT id FROM (
    SELECT id,
      ROW_NUMBER() OVER (PARTITION BY email ORDER BY created_at DESC) AS rn
    FROM public.profiles
  ) t
  WHERE t.rn = 1
);

-- Menu items: anon can read; authenticated (admin) can write via RLS
-- Deduplicate by name+category keeping the newest; then enforce a partial unique index
DELETE FROM public.menu_items
WHERE id NOT IN (
  SELECT id FROM (
    SELECT id,
      ROW_NUMBER() OVER (
        PARTITION BY LOWER(name), category
        ORDER BY created_at DESC
      ) AS rn
    FROM public.menu_items
  ) t
  WHERE t.rn = 1
);

CREATE UNIQUE INDEX IF NOT EXISTS menu_items_name_category_unique
  ON public.menu_items (LOWER(name), category)
  WHERE available = TRUE;

REVOKE ALL ON public.menu_items FROM anon, authenticated;
GRANT SELECT ON public.menu_items TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.menu_items TO authenticated;

-- Bookings: authenticated users can read/insert/update/delete subject to RLS
-- Deduplicate any existing rows that violate the unique_user_slot constraint
DELETE FROM public.bookings
WHERE id NOT IN (
  SELECT id FROM (
    SELECT id,
      ROW_NUMBER() OVER (
        PARTITION BY user_id, booking_date, booking_time
        ORDER BY created_at DESC
      ) AS rn
    FROM public.bookings
  ) t
  WHERE t.rn = 1
);

REVOKE ALL ON public.bookings FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.bookings TO authenticated;

-- Sequences & functions
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

-- ============================================================================
-- 6. SEED 6 SAMPLE MENU ITEMS (Only if menu_items is currently empty)
-- ============================================================================
INSERT INTO public.menu_items (name, description, price, category, image_url, available)
SELECT v.name, v.description, v.price, v.category, v.image_url, v.available
FROM (
  VALUES
    ('Butter Croissant', 'Flaky, golden French-style croissant baked fresh every morning with Normandy butter.', 4.50, 'Pastries', 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=600&auto=format&fit=crop', TRUE),
    ('Pain au Chocolat', 'Crisp laminated pastry filled with two batons of rich 70% dark chocolate.', 5.00, 'Pastries', 'https://images.unsplash.com/photo-1530610476181-d83430b64dcd?w=600&auto=format&fit=crop', TRUE),
    ('Country Sourdough Loaf', '36-hour naturally leavened sourdough with a caramelized crust and open crumb.', 8.50, 'Breads', 'https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600&auto=format&fit=crop', TRUE),
    ('Strawberry Chantilly Cake', 'Light vanilla sponge layered with whipped mascarpone cream and fresh berries.', 6.50, 'Cakes', 'https://images.unsplash.com/photo-1565958011703-44f9829ba187?w=600&auto=format&fit=crop', TRUE),
    ('Salted Caramel Tart', 'Crisp chocolate sablé shell filled with silky salted caramel and dark ganache.', 6.25, 'Cakes', 'https://images.unsplash.com/photo-1519915028121-7d3463d20b13?w=600&auto=format&fit=crop', TRUE),
    ('Honey Oat Latte', 'Double shot espresso with steamed oat milk and local wildflower honey.', 5.20, 'Drinks', 'https://images.unsplash.com/photo-1541167760496-1628856ab772?w=600&auto=format&fit=crop', TRUE)
) AS v(name, description, price, category, image_url, available)
WHERE NOT EXISTS (SELECT 1 FROM public.menu_items LIMIT 1);

-- ============================================================================
-- 7. BACKFILL EXISTING AUTH USERS & PROMOTE ADMIN
-- ============================================================================
INSERT INTO public.profiles (id, email, role)
SELECT id, email, 'customer'
FROM auth.users
ON CONFLICT (id) DO NOTHING;

UPDATE public.profiles
SET role = 'admin'
WHERE email = 'admin@test.com';
