CREATE OR REPLACE FUNCTION public.has_permission(permission_name text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT
    COALESCE(public.current_user_role() = 'OWNER', false)
    OR EXISTS (
      SELECT 1
      FROM public.user_permissions up
      WHERE up.user_id = (SELECT auth.uid())
        AND up.permission = permission_name
    );
$function$;
