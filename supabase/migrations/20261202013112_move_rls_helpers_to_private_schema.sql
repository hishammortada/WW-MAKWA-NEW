CREATE SCHEMA IF NOT EXISTS private AUTHORIZATION postgres;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE OR REPLACE FUNCTION private.current_user_role()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  SELECT ur.role FROM public.user_roles AS ur
  WHERE auth.uid() IS NOT NULL AND ur.user_id = (SELECT auth.uid())
  LIMIT 1;
$function$;

CREATE OR REPLACE FUNCTION private.has_permission(permission_name text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  SELECT auth.uid() IS NOT NULL AND (
    COALESCE(private.current_user_role() = 'OWNER', false)
    OR (
      COALESCE(private.current_user_role() = 'DEPUTY', false)
      AND permission_name = ANY (ARRAY[
        'orders.view', 'orders.update', 'orders.delete',
        'services.manage', 'reviews.manage'
      ]::text[])
    )
    OR EXISTS (
      SELECT 1 FROM public.user_permissions AS up
      WHERE up.user_id = (SELECT auth.uid())
        AND up.permission = permission_name
    )
  );
$function$;

CREATE OR REPLACE FUNCTION private.is_admin()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  SELECT COALESCE(private.current_user_role() IN ('OWNER','DEPUTY'), false);
$function$;

CREATE OR REPLACE FUNCTION private.is_owner()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
  SELECT COALESCE(private.current_user_role() = 'OWNER', false);
$function$;

REVOKE ALL ON FUNCTION private.current_user_role() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.has_permission(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.is_owner() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.current_user_role() TO authenticated;
GRANT EXECUTE ON FUNCTION private.has_permission(text) TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_owner() TO authenticated;

DROP POLICY IF EXISTS orders_staff_select ON public.orders;
CREATE POLICY orders_staff_select ON public.orders FOR SELECT TO authenticated USING (private.has_permission('orders.view'));
DROP POLICY IF EXISTS orders_staff_update ON public.orders;
CREATE POLICY orders_staff_update ON public.orders FOR UPDATE TO authenticated USING (private.has_permission('orders.update')) WITH CHECK (private.has_permission('orders.update'));
DROP POLICY IF EXISTS orders_staff_delete ON public.orders;
CREATE POLICY orders_staff_delete ON public.orders FOR DELETE TO authenticated USING (private.has_permission('orders.delete'));

DROP POLICY IF EXISTS order_items_staff_select ON public.order_items;
CREATE POLICY order_items_staff_select ON public.order_items FOR SELECT TO authenticated USING (private.has_permission('orders.view'));
DROP POLICY IF EXISTS order_items_staff_update ON public.order_items;
CREATE POLICY order_items_staff_update ON public.order_items FOR UPDATE TO authenticated USING (private.has_permission('orders.update')) WITH CHECK (private.has_permission('orders.update'));
DROP POLICY IF EXISTS order_items_staff_delete ON public.order_items;
CREATE POLICY order_items_staff_delete ON public.order_items FOR DELETE TO authenticated USING (private.has_permission('orders.delete'));

DROP POLICY IF EXISTS services_staff_insert ON public.services;
CREATE POLICY services_staff_insert ON public.services FOR INSERT TO authenticated WITH CHECK (private.has_permission('services.manage'));
DROP POLICY IF EXISTS services_staff_update ON public.services;
CREATE POLICY services_staff_update ON public.services FOR UPDATE TO authenticated USING (private.has_permission('services.manage')) WITH CHECK (private.has_permission('services.manage'));
DROP POLICY IF EXISTS services_staff_delete ON public.services;
CREATE POLICY services_staff_delete ON public.services FOR DELETE TO authenticated USING (private.has_permission('services.manage'));

DROP POLICY IF EXISTS reviews_staff_read_all ON public.reviews;
CREATE POLICY reviews_staff_read_all ON public.reviews FOR SELECT TO authenticated USING (private.has_permission('reviews.manage'));
DROP POLICY IF EXISTS reviews_staff_update ON public.reviews;
CREATE POLICY reviews_staff_update ON public.reviews FOR UPDATE TO authenticated USING (private.has_permission('reviews.manage')) WITH CHECK (private.has_permission('reviews.manage'));
DROP POLICY IF EXISTS reviews_staff_delete ON public.reviews;
CREATE POLICY reviews_staff_delete ON public.reviews FOR DELETE TO authenticated USING (private.has_permission('reviews.manage'));

DROP POLICY IF EXISTS settings_staff_update ON public.settings;
CREATE POLICY settings_staff_update ON public.settings FOR UPDATE TO authenticated USING (private.has_permission('settings.manage')) WITH CHECK (private.has_permission('settings.manage'));

DROP POLICY IF EXISTS user_roles_owner_insert ON public.user_roles;
CREATE POLICY user_roles_owner_insert ON public.user_roles FOR INSERT TO authenticated WITH CHECK (private.is_owner());
DROP POLICY IF EXISTS user_roles_owner_update ON public.user_roles;
CREATE POLICY user_roles_owner_update ON public.user_roles FOR UPDATE TO authenticated USING (private.is_owner()) WITH CHECK (private.is_owner());
DROP POLICY IF EXISTS user_roles_owner_delete ON public.user_roles;
CREATE POLICY user_roles_owner_delete ON public.user_roles FOR DELETE TO authenticated USING (private.is_owner());
DROP POLICY IF EXISTS user_roles_read_self_or_admin ON public.user_roles;
CREATE POLICY user_roles_read_self_or_admin ON public.user_roles FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()) OR private.is_admin());

DROP POLICY IF EXISTS user_permissions_admin_insert ON public.user_permissions;
CREATE POLICY user_permissions_admin_insert ON public.user_permissions FOR INSERT TO authenticated WITH CHECK (private.is_admin());
DROP POLICY IF EXISTS user_permissions_admin_update ON public.user_permissions;
CREATE POLICY user_permissions_admin_update ON public.user_permissions FOR UPDATE TO authenticated USING (private.is_admin()) WITH CHECK (private.is_admin());
DROP POLICY IF EXISTS user_permissions_admin_delete ON public.user_permissions;
CREATE POLICY user_permissions_admin_delete ON public.user_permissions FOR DELETE TO authenticated USING (private.is_admin());
DROP POLICY IF EXISTS user_permissions_read_self_or_admin ON public.user_permissions;
CREATE POLICY user_permissions_read_self_or_admin ON public.user_permissions FOR SELECT TO authenticated USING (user_id = (SELECT auth.uid()) OR private.is_admin());

DROP POLICY IF EXISTS service_images_staff_insert ON storage.objects;
CREATE POLICY service_images_staff_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'service-images' AND private.has_permission('services.manage') AND (storage.foldername(name))[1] = 'service-images');
DROP POLICY IF EXISTS service_images_staff_update ON storage.objects;
CREATE POLICY service_images_staff_update ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'service-images' AND private.has_permission('services.manage') AND (storage.foldername(name))[1] = 'service-images') WITH CHECK (bucket_id = 'service-images' AND private.has_permission('services.manage') AND (storage.foldername(name))[1] = 'service-images');
DROP POLICY IF EXISTS service_images_staff_delete ON storage.objects;
CREATE POLICY service_images_staff_delete ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'service-images' AND private.has_permission('services.manage') AND (storage.foldername(name))[1] = 'service-images');

REVOKE ALL ON FUNCTION public.has_permission(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_owner() FROM PUBLIC, anon, authenticated;
