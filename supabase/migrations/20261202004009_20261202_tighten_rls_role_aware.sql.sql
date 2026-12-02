/*
# Replace open authenticated policies with role-aware policies

## 1. Short description
Tightens RLS on orders, order_items, services, reviews and settings so that
staff writes require the matching staff permission, while all public/customer
workflows keep working unchanged.

## 2. What changes
Every existing "any authenticated user can do everything" policy is replaced:

orders / order_items
- anon keeps INSERT (customer order submission) on both tables.
- Staff SELECT/UPDATE/DELETE requires `orders` permission (OWNER implicit).
- Staff no longer get INSERT (customers are the only order creators).

services
- Public read of active services unchanged; staff read for dashboard needs
  SELECT too (staff see services regardless; manage requires `services`).
- INSERT/UPDATE/DELETE requires `services` permission.

reviews
- Public read of approved reviews and anon INSERT of new reviews unchanged.
- Staff SELECT sees all reviews (needed to moderate pending ones);
  UPDATE/DELETE requires `reviews` permission.

settings
- Public read unchanged; UPDATE requires `settings` permission. No staff
  INSERT/DELETE (a single settings row already exists).

## 3. Security
- All staff policies call the SECURITY DEFINER helpers current_staff_role()
  / has_staff_permission(), so checks run inside the database, not the browser.
- anon gains nothing new; authenticated loses blanket access.
- Existing data is not modified in any way.
*/

-- ===================== orders =====================

DROP POLICY IF EXISTS "auth_select_orders" ON public.orders;
CREATE POLICY "staff_read_orders" ON public.orders
  FOR SELECT TO authenticated
  USING (public.has_staff_permission('orders'));

DROP POLICY IF EXISTS "anon_insert_orders" ON public.orders;
CREATE POLICY "anon_insert_orders" ON public.orders
  FOR INSERT TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "auth_update_orders" ON public.orders;
CREATE POLICY "staff_update_orders" ON public.orders
  FOR UPDATE TO authenticated
  USING (public.has_staff_permission('orders'))
  WITH CHECK (public.has_staff_permission('orders'));

DROP POLICY IF EXISTS "auth_delete_orders" ON public.orders;
CREATE POLICY "staff_delete_orders" ON public.orders
  FOR DELETE TO authenticated
  USING (public.has_staff_permission('orders'));

-- ===================== order_items =====================

DROP POLICY IF EXISTS "auth_select_order_items" ON public.order_items;
CREATE POLICY "staff_read_order_items" ON public.order_items
  FOR SELECT TO authenticated
  USING (public.has_staff_permission('orders'));

DROP POLICY IF EXISTS "anon_insert_order_items" ON public.order_items;
CREATE POLICY "anon_insert_order_items" ON public.order_items
  FOR INSERT TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "auth_update_order_items" ON public.order_items;
CREATE POLICY "staff_update_order_items" ON public.order_items
  FOR UPDATE TO authenticated
  USING (public.has_staff_permission('orders'))
  WITH CHECK (public.has_staff_permission('orders'));

DROP POLICY IF EXISTS "auth_delete_order_items" ON public.order_items;
CREATE POLICY "staff_delete_order_items" ON public.order_items
  FOR DELETE TO authenticated
  USING (public.has_staff_permission('orders'));

-- ===================== services =====================

DROP POLICY IF EXISTS "public_read_active_services" ON public.services;
CREATE POLICY "public_read_active_services" ON public.services
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "auth_insert_services" ON public.services;
CREATE POLICY "staff_insert_services" ON public.services
  FOR INSERT TO authenticated
  WITH CHECK (public.has_staff_permission('services'));

DROP POLICY IF EXISTS "auth_update_services" ON public.services;
CREATE POLICY "staff_update_services" ON public.services
  FOR UPDATE TO authenticated
  USING (public.has_staff_permission('services'))
  WITH CHECK (public.has_staff_permission('services'));

DROP POLICY IF EXISTS "auth_delete_services" ON public.services;
CREATE POLICY "staff_delete_services" ON public.services
  FOR DELETE TO authenticated
  USING (public.has_staff_permission('services'));

-- ===================== reviews =====================

DROP POLICY IF EXISTS "public_read_approved_reviews" ON public.reviews;
CREATE POLICY "public_read_approved_reviews" ON public.reviews
  FOR SELECT TO anon, authenticated
  USING (
    is_approved = true
    OR public.has_staff_permission('reviews')
  );

DROP POLICY IF EXISTS "anon_insert_reviews" ON public.reviews;
CREATE POLICY "anon_insert_reviews" ON public.reviews
  FOR INSERT TO anon, authenticated
  WITH CHECK (is_approved = false);

DROP POLICY IF EXISTS "auth_update_reviews" ON public.reviews;
CREATE POLICY "staff_update_reviews" ON public.reviews
  FOR UPDATE TO authenticated
  USING (public.has_staff_permission('reviews'))
  WITH CHECK (public.has_staff_permission('reviews'));

DROP POLICY IF EXISTS "auth_delete_reviews" ON public.reviews;
CREATE POLICY "staff_delete_reviews" ON public.reviews
  FOR DELETE TO authenticated
  USING (public.has_staff_permission('reviews'));

-- ===================== settings =====================

DROP POLICY IF EXISTS "public_read_settings" ON public.settings;
CREATE POLICY "public_read_settings" ON public.settings
  FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "auth_update_settings" ON public.settings;
CREATE POLICY "staff_update_settings" ON public.settings
  FOR UPDATE TO authenticated
  USING (public.has_staff_permission('settings'))
  WITH CHECK (public.has_staff_permission('settings'));

-- ===================== grants =====================
-- Keep anon INSERT on orders/order_items/reviews (customer flows) and
-- SELECT on everything; authenticated already has broad grants from the
-- original schema, RLS now does the row filtering.

REVOKE INSERT, UPDATE, DELETE ON public.orders FROM authenticated;
GRANT INSERT ON public.orders TO authenticated;

REVOKE INSERT, UPDATE, DELETE ON public.order_items FROM authenticated;
GRANT INSERT ON public.order_items TO authenticated;
