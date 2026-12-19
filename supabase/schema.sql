-- ============================================================================
-- Sweet Crumbs Bakery - Supabase Database Schema, RLS, Triggers & Seed Data
-- Run this entire script in the Supabase SQL Editor.
-- ============================================================================

-- 1. PROFILES TABLE (roles: 'customer' | 'admin')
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

-- Profiles RLS Policies:
-- Users can read their own profile; admins can read all profiles.
-- Nobody can insert/update/delete their own role via client API.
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
-- 2. MENU ITEMS TABLE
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
-- 3. BOOKINGS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) >= 2),
  email TEXT NOT NULL CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone TEXT NOT NULL CHECK (char_length(regexp_replace(phone, '\D', '', 'g')) >= 7),
  booking_date DATE NOT NULL CHECK (booking_date >= CURRENT_DATE),
  booking_time TIME NOT NULL,
  guests INTEGER NOT NULL CHECK (guests >= 1 AND guests <= 20),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'cancelled')),
  idempotency_key TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT unique_booking_idempotency UNIQUE (user_id, idempotency_key),
  CONSTRAINT unique_user_slot UNIQUE (user_id, booking_date, booking_time)
);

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
-- 4. SEED DATA FOR MENU ITEMS
-- ============================================================================
INSERT INTO public.menu_items (name, description, price, category, image_url, available)
VALUES
  ('Butter Croissant', 'Flaky, golden French-style croissant baked fresh every morning with Normandy butter.', 4.50, 'Pastries', 'https://images.unsplash.com/photo-1555507036-ab1f4038808a?w=600&auto=format&fit=crop', TRUE),
  ('Pain au Chocolat', 'Crisp laminated pastry filled with two batons of rich 70% dark chocolate.', 5.00, 'Pastries', 'https://images.unsplash.com/photo-1530610476181-d83430b64dcd?w=600&auto=format&fit=crop', TRUE),
  ('Cinnamon Brioche Roll', 'Soft brioche swirled with Ceylon cinnamon, brown sugar, and vanilla bean glaze.', 4.75, 'Pastries', 'https://images.unsplash.com/photo-1509365465985-25d11c17e812?w=600&auto=format&fit=crop', TRUE),
  ('Country Sourdough Loaf', '36-hour naturally leavened sourdough with a caramelized crust and open crumb.', 8.50, 'Breads', 'https://images.unsplash.com/photo-1585478259715-876acc5be8eb?w=600&auto=format&fit=crop', TRUE),
  ('Rosemary Sea Salt Focaccia', 'Olive-oil-rich focaccia topped with fresh garden rosemary and flaky Maldon salt.', 7.00, 'Breads', 'https://images.unsplash.com/photo-1573140247632-f8fd74997d5c?w=600&auto=format&fit=crop', TRUE),
  ('Strawberry Chantilly Cake', 'Light vanilla sponge layered with whipped mascarpone cream and fresh berries.', 6.50, 'Cakes', 'https://images.unsplash.com/photo-1565958011703-44f9829ba187?w=600&auto=format&fit=crop', TRUE),
  ('Salted Caramel Tart', 'Crisp chocolate sablé shell filled with silky salted caramel and dark ganache.', 6.25, 'Cakes', 'https://images.unsplash.com/photo-1519915028121-7d3463d20b13?w=600&auto=format&fit=crop', TRUE),
  ('Honey Oat Latte', 'Double shot espresso with steamed oat milk and local wildflower honey.', 5.20, 'Drinks', 'https://images.unsplash.com/photo-1541167760496-1628856ab772?w=600&auto=format&fit=crop', TRUE),
  ('Matcha Cream Latte', 'Ceremonial-grade Uji matcha whisked over ice with lightly sweetened milk.', 5.50, 'Drinks', 'https://images.unsplash.com/photo-1515823064-d6e0c04616a7?w=600&auto=format&fit=crop', TRUE)
ON CONFLICT DO NOTHING;

-- ============================================================================
-- 5. PROMOTE ADMIN USER (Run AFTER creating admin@test.com in Supabase Auth)
-- ============================================================================
-- UPDATE public.profiles
-- SET role = 'admin'
-- WHERE email = 'admin@test.com';
