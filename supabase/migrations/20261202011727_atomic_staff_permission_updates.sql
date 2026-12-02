CREATE OR REPLACE FUNCTION public.replace_user_permissions(
  p_user_id uuid,
  p_permissions text[],
  p_granted_by uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF (SELECT auth.role()) IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'service role required';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = p_user_id) THEN
    RAISE EXCEPTION 'target user role not found';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM unnest(COALESCE(p_permissions, ARRAY[]::text[])) AS requested(permission)
    WHERE requested.permission <> ALL (ARRAY[
      'orders.view', 'orders.update', 'orders.delete',
      'services.manage', 'reviews.manage', 'settings.manage'
    ]::text[])
  ) THEN
    RAISE EXCEPTION 'unknown permission';
  END IF;

  DELETE FROM public.user_permissions WHERE user_id = p_user_id;

  INSERT INTO public.user_permissions (user_id, permission, granted_by)
  SELECT p_user_id, requested.permission, p_granted_by
  FROM (
    SELECT DISTINCT permission
    FROM unnest(COALESCE(p_permissions, ARRAY[]::text[])) AS requested(permission)
  ) AS requested;
END;
$function$;

CREATE OR REPLACE FUNCTION public.change_user_role_and_clear_permissions(
  p_user_id uuid,
  p_actor_id uuid,
  p_new_role text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO ''
AS $function$
BEGIN
  IF (SELECT auth.role()) IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'service role required';
  END IF;

  IF p_user_id = p_actor_id THEN
    RAISE EXCEPTION 'cannot change own role';
  END IF;

  IF p_new_role NOT IN ('DEPUTY', 'MANAGER', 'EMPLOYEE') THEN
    RAISE EXCEPTION 'invalid role';
  END IF;

  UPDATE public.user_roles
  SET role = p_new_role
  WHERE user_id = p_user_id
    AND role <> 'OWNER';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'target role not found or protected';
  END IF;

  DELETE FROM public.user_permissions WHERE user_id = p_user_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.replace_user_permissions(uuid, text[], uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.change_user_role_and_clear_permissions(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.replace_user_permissions(uuid, text[], uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.change_user_role_and_clear_permissions(uuid, uuid, text) TO service_role;
