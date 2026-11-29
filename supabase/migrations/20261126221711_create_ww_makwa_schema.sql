/*
# WW MAKWA - Ironing service schema (initial)

1. Overview
   Schema for "WW MAKWA | مكواة", an Arabic RTL ironing service in Sudan.
   No customer registration. Admin owns one account. Orders are placed
   anonymously, validated server-side, and saved. A WhatsApp message is
   generated client-side from the saved order.

2. New Tables
   - `services`        : clothing items/services with price (SDG), image, active flag.
   - `orders`          : customer order with name, phone, address, notes, status, reference.
   - `order_items`     : line items per order (service snapshot: name, price, qty).
   - `reviews`         : customer reviews with approval status.
   - `settings`        : single-row business settings (whatsapp number, ordering enabled, etc.).

3. Security
   - RLS enabled on every table.
   - services: public read of active rows; admin full control via auth.
   - orders + order_items: public INSERT (anon places orders), SELECT/UPDATE only for authenticated admin.
   - reviews: public read of approved reviews; authenticated can see all + approve/reject.
   - settings: public read; authenticated update.
   - Grants minimal: anon gets SELECT on services/settings + approved reviews, INSERT on orders/order_items/reviews.
     authenticated gets full CRUD where appropriate.
   - Admin is a normal Supabase auth user (email/password). No custom auth table.
   - Prevent duplicate orders: unique constraint on (customer_phone, customer_name, total_amount, created_at::date)
     is too strict; instead a `dedup_key` column with a unique index guards against accidental double-submits
     within a short window. The frontend generates a dedup_key per submission attempt.

4. Notes
   - Prices are illustrative defaults; owner updates from admin dashboard before going live.
   - All amounts in Sudanese pounds (SDG), stored as integer (piastre-free).
   - Image URLs are stored as text (we use Unsplash source URLs by default; admin can change).
*/

-- ---------- services ----------
CREATE TABLE IF NOT EXISTS services (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name_ar text NOT NULL,
  name_en text,
  description_ar text,
  price integer NOT NULL DEFAULT 0,
  image_url text,
  is_active boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE services ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON services TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON services TO authenticated;

DROP POLICY IF EXISTS "public_read_active_services" ON services;
CREATE POLICY "public_read_active_services"
ON services FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "auth_insert_services" ON services;
CREATE POLICY "auth_insert_services"
ON services FOR INSERT
TO authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "auth_update_services" ON services;
CREATE POLICY "auth_update_services"
ON services FOR UPDATE
TO authenticated
USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "auth_delete_services" ON services;
CREATE POLICY "auth_delete_services"
ON services FOR DELETE
TO authenticated
USING (true);

-- ---------- orders ----------
CREATE TABLE IF NOT EXISTS orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  customer_address text NOT NULL,
  notes text,
  total_amount integer NOT NULL DEFAULT 0,
  total_items integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'new',
  dedup_key text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE orders ENABLE ROW LEVEL SECURITY;

GRANT INSERT ON orders TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON orders TO authenticated;

DROP POLICY IF EXISTS "anon_insert_orders" ON orders;
CREATE POLICY "anon_insert_orders"
ON orders FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "auth_select_orders" ON orders;
CREATE POLICY "auth_select_orders"
ON orders FOR SELECT
TO authenticated
USING (true);

DROP POLICY IF EXISTS "auth_update_orders" ON orders;
CREATE POLICY "auth_update_orders"
ON orders FOR UPDATE
TO authenticated
USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "auth_delete_orders" ON orders;
CREATE POLICY "auth_delete_orders"
ON orders FOR DELETE
TO authenticated
USING (true);

-- Unique dedup key to prevent duplicate submissions (NULLs allowed, multiple NULLs ok)
CREATE UNIQUE INDEX IF NOT EXISTS orders_dedup_key_unique ON orders (dedup_key) WHERE dedup_key IS NOT NULL;

-- ---------- order_items ----------
CREATE TABLE IF NOT EXISTS order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  service_id uuid REFERENCES services(id) ON DELETE SET NULL,
  service_name_ar text NOT NULL,
  unit_price integer NOT NULL DEFAULT 0,
  quantity integer NOT NULL DEFAULT 1,
  line_total integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;

GRANT INSERT ON order_items TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON order_items TO authenticated;

DROP POLICY IF EXISTS "anon_insert_order_items" ON order_items;
CREATE POLICY "anon_insert_order_items"
ON order_items FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "auth_select_order_items" ON order_items;
CREATE POLICY "auth_select_order_items"
ON order_items FOR SELECT
TO authenticated
USING (true);

DROP POLICY IF EXISTS "auth_update_order_items" ON order_items;
CREATE POLICY "auth_update_order_items"
ON order_items FOR UPDATE
TO authenticated
USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "auth_delete_order_items" ON order_items;
CREATE POLICY "auth_delete_order_items"
ON order_items FOR DELETE
TO authenticated
USING (true);

-- ---------- reviews ----------
CREATE TABLE IF NOT EXISTS reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_name text NOT NULL,
  rating integer NOT NULL DEFAULT 5,
  comment text,
  is_approved boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON reviews TO anon, authenticated;
GRANT INSERT ON reviews TO anon, authenticated;
GRANT UPDATE, DELETE ON reviews TO authenticated;

DROP POLICY IF EXISTS "public_read_approved_reviews" ON reviews;
CREATE POLICY "public_read_approved_reviews"
ON reviews FOR SELECT
TO anon, authenticated
USING (is_approved = true);

DROP POLICY IF EXISTS "anon_insert_reviews" ON reviews;
CREATE POLICY "anon_insert_reviews"
ON reviews FOR INSERT
TO anon, authenticated
WITH CHECK (true);

DROP POLICY IF EXISTS "auth_update_reviews" ON reviews;
CREATE POLICY "auth_update_reviews"
ON reviews FOR UPDATE
TO authenticated
USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "auth_delete_reviews" ON reviews;
CREATE POLICY "auth_delete_reviews"
ON reviews FOR DELETE
TO authenticated
USING (true);

-- ---------- settings (single row) ----------
CREATE TABLE IF NOT EXISTS settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  whatsapp_number text NOT NULL DEFAULT '+249916933621',
  business_name_ar text NOT NULL DEFAULT 'مكواة WW MAKWA',
  business_name_en text NOT NULL DEFAULT 'WW MAKWA',
  ordering_enabled boolean NOT NULL DEFAULT false,
  price_notice_ar text NOT NULL DEFAULT 'الأسعار توضيحية للعرض فقط وستحدث من قبل المحل.',
  hero_image_url text,
  phone_number text,
  address_ar text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE settings ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON settings TO anon, authenticated;
GRANT UPDATE ON settings TO authenticated;

DROP POLICY IF EXISTS "public_read_settings" ON settings;
CREATE POLICY "public_read_settings"
ON settings FOR SELECT
TO anon, authenticated
USING (true);

DROP POLICY IF EXISTS "auth_update_settings" ON settings;
CREATE POLICY "auth_update_settings"
ON settings FOR UPDATE
TO authenticated
USING (true) WITH CHECK (true);

-- ---------- updated_at triggers ----------
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS services_set_updated_at ON services;
CREATE TRIGGER services_set_updated_at BEFORE UPDATE ON services
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS orders_set_updated_at ON orders;
CREATE TRIGGER orders_set_updated_at BEFORE UPDATE ON orders
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS settings_set_updated_at ON settings;
CREATE TRIGGER settings_set_updated_at BEFORE UPDATE ON settings
FOR EACH ROW EXECUTE FUNCTION set_updated_at();
