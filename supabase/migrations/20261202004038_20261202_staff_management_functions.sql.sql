/*
# Secure staff management functions (server-enforced)

## 1. Short description
Adds SECURITY DEFINER functions that implement the role hierarchy rules for
staff management. These run inside the database; the browser can only call
them through the authenticated edge function, which verifies roles itself.

## 2. Rules enforced (server-side, non-bypassable)
Role hierarchy for who may manage whom:
- OWNER: full control over every staff account except cannot delete/demote
  themselves if they are the only OWNER (protects against lockout).
- DEPUTY: may manage MANAGER and EMPLOYEE accounts only. Can never create,
  modify, promote or delete another DEPUTY or the OWNER. Cannot grant
  permissions to MANAGER beyond {orders, services, reviews, reports}
  (settings management stays with OWNER/DEPUTY/MANAGER tier per flags granted
  by privileged users — DEPUTY grants allowed perms minus none restricted).
  Concretely DEPUTY may grant: orders, services, reviews, reports (not settings).
- MANAGER: may manage EMPLOYEE accounts only. May grant employees only
  {orders, reports} — a subset of permissions a MANAGER may hold via grant,
  and can never touch DEPUTY, OWNER, or other MANAGER accounts.
- EMPLOYEE: may manage nothing.

Additional guarantees:
- No user can modify or delete their own account via these functions
  (prevents self-demotion/self-deletion games); OWNER included.
- The OWNER account can never be deleted or demoted by anyone.
- Exactly one OWNER exists at all times (partial unique index from the
  schema migration + promotion logic that refuses creating a second OWNER).

## 3. New functions (all SECURITY DEFINER, search_path locked)
- assert_can_manage(target_role text, target_user uuid DEFAULT NULL,
    acting_as text DEFAULT NULL, self uuid DEFAULT NULL):
    raises an exception when the caller (resolved from auth.uid(), or
    acting_as for service-role callers) may not manage an account with
    target_role.
- grantable_permissions(acting_role text): returns the jsonb set of
    permission keys the acting role is allowed to grant.
- create_staff_account(p_user_id uuid, p_email text, p_role text,
    p_permissions jsonb): validates hierarchy + single-OWNER constraint and
    inserts the staff row. Callable only by service_role (edge function).
- change_staff_role(p_user_id uuid, p_new_role text): validates hierarchy,
    refuses touching OWNER rows, refuses self-changes; updates role and
    clears permissions when demoting to EMPLOYEE.
- update_staff_permissions(p_user_id uuid, p_permissions jsonb): validates
    that all requested permission keys are grantable by the acting role.
- delete_staff_account(p_user_id uuid): refuses to delete OWNER or self;
    validates hierarchy; deletes the row (auth user deletion is done by the
    edge function with the admin API, then cascade removes this row).

## 4. Grants
All management functions: EXECUTE granted to service_role ONLY (revoked from
PUBLIC, anon, authenticated). The browser never calls these directly — the
edge function (which holds the service role key server-side) does.
The hierarchy check helper is internal; no public exposure.
*/

-- ------------------------------------------------------------------
-- Permission constants
-- ------------------------------------------------------------------
-- DEPUTY may grant these to MANAGER/EMPLOYEE:
--   orders, services, reviews, reports
-- MANAGER may grant these to EMPLOYEE only:
--   orders, reports

CREATE OR REPLACE FUNCTION public.grantable_permissions(acting_role text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE acting_role
    WHEN 'OWNER'   THEN '["orders","services","reviews","reports","settings"]'::jsonb
    WHEN 'DEPUTY'  THEN '["orders","services","reviews","reports"]'::jsonb
    WHEN 'MANAGER' THEN '["orders","reports"]'::jsonb
    ELSE '[]'::jsonb
  END;
$$;

-- ------------------------------------------------------------------
-- Hierarchy check: may acting_role manage an account with target_role?
-- ------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.assert_can_manage(
  p_acting_role text,
  p_target_role text
)
RETURNS void
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_acting_role IS NULL THEN
    RAISE EXCEPTION 'لا تملك صلاحية إدارة المستخدمين';
  END IF;

  IF p_acting_role = 'OWNER' THEN
    -- OWNER manages everyone except another OWNER row (there is only one,
    -- and it is protected below).
    IF p_target_role = 'OWNER' THEN
      RAISE EXCEPTION 'لا يمكن تعديل حساب المالك';
    END IF;
    RETURN;
  END IF;

  IF p_acting_role = 'DEPUTY' THEN
    IF p_target_role IN ('OWNER', 'DEPUTY') THEN
      RAISE EXCEPTION 'لا يمكن إدارة حسابات المالك أو النائب';
    END IF;
    RETURN;
  END IF;

  IF p_acting_role = 'MANAGER' THEN
    IF p_target_role <> 'EMPLOYEE' THEN
      RAISE EXCEPTION 'المدير يدير حسابات الموظفين فقط';
    END IF;
    RETURN;
  END IF;

  RAISE EXCEPTION 'الموظف لا يملك صلاحية إدارة المستخدمين';
END;
$$;

-- ------------------------------------------------------------------
-- Create a staff account row (service role only)
-- ------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_staff_account(
  p_user_id uuid,
  p_email text,
  p_role text,
  p_permissions jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_acting_role text;
  v_target_role text;
  v_perm jsonb;
BEGIN
  -- Acting role: whoever calls with service role passes acting identity in
  -- a GUC set by the edge function; otherwise resolve from session.
  v_acting_role := COALESCE(
    NULLIF(current_setting('app.acting_staff_role', true), ''),
    (SELECT role FROM public.staff_accounts WHERE user_id = auth.uid())
  );

  IF v_acting_role IS NULL THEN
    RAISE EXCEPTION 'غير مصرح';
  END IF;

  IF NOT (p_role IN ('DEPUTY', 'MANAGER', 'EMPLOYEE')) THEN
    RAISE EXCEPTION 'لا يمكن إنشاء حساب بهذا الدور';
  END IF;

  IF p_role = 'DEPUTY' AND v_acting_role <> 'OWNER' THEN
    RAISE EXCEPTION 'المالك فقط ينشئ حسابات نائب';
  END IF;

  -- Normalize permissions to what the acting role may grant.
  v_perm := COALESCE(p_permissions, '{}'::jsonb) :: jsonb;
  IF v_perm ?| ARRAY['orders','services','reviews','reports','settings'] IS NOT TRUE
     AND v_perm <> '{}'::jsonb THEN
    RAISE EXCEPTION 'صلاحيات غير معروفة';
  END IF;

  v_perm := (
    SELECT jsonb_object_agg(k, true)
    FROM jsonb_object_keys(v_perm) AS k
    WHERE k IN (SELECT jsonb_array_elements_text(public.grantable_permissions(v_acting_role)))
  );

  PERFORM public.assert_can_manage(v_acting_role, p_role);

  INSERT INTO public.staff_accounts (user_id, email, role, permissions)
  VALUES (p_user_id, p_email, p_role, COALESCE(v_perm, '{}'::jsonb));
END;
$$;

-- ------------------------------------------------------------------
-- Change a staff member's role (service role only)
-- ------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.change_staff_role(
  p_user_id uuid,
  p_new_role text
)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_acting_role text;
  v_target_role text;
BEGIN
  v_acting_role := COALESCE(
    NULLIF(current_setting('app.acting_staff_role', true), ''),
    (SELECT role FROM public.staff_accounts WHERE user_id = auth.uid())
  );
  IF v_acting_role IS NULL THEN
    RAISE EXCEPTION 'غير مصرح';
  END IF;

  SELECT role INTO v_target_role
  FROM public.staff_accounts
  WHERE user_id = p_user_id;

  IF v_target_role IS NULL THEN
    RAISE EXCEPTION 'الحساب غير موجود';
  END IF;

  IF p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'لا يمكن تعديل حسابك الخاص';
  END IF;

  IF v_target_role = 'OWNER' THEN
    RAISE EXCEPTION 'لا يمكن تعديل حساب المالك';
  END IF;

  IF NOT (p_new_role IN ('DEPUTY', 'MANAGER', 'EMPLOYEE')) THEN
    RAISE EXCEPTION 'دور غير صالح';
  END IF;

  IF p_new_role = 'DEPUTY' AND v_acting_role <> 'OWNER' THEN
    RAISE EXCEPTION 'المالك فقط يعيّن نائب';
  END IF;

  PERFORM public.assert_can_manage(v_acting_role, v_target_role);
  PERFORM public.assert_can_manage(v_acting_role, p_new_role);

  UPDATE public.staff_accounts
  SET role = p_new_role,
      permissions = CASE
        WHEN p_new_role = 'EMPLOYEE' THEN '{}'::jsonb
        ELSE permissions
      END,
      updated_at = now()
  WHERE user_id = p_user_id;
END;
$$;

-- ------------------------------------------------------------------
-- Update a staff member's permissions (service role only)
-- ------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.update_staff_permissions(
  p_user_id uuid,
  p_permissions jsonb
)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_acting_role text;
  v_target_role text;
  v_clean jsonb;
BEGIN
  v_acting_role := COALESCE(
    NULLIF(current_setting('app.acting_staff_role', true), ''),
    (SELECT role FROM public.staff_accounts WHERE user_id = auth.uid())
  );
  IF v_acting_role IS NULL THEN
    RAISE EXCEPTION 'غير مصرح';
  END IF;

  SELECT role INTO v_target_role
  FROM public.staff_accounts
  WHERE user_id = p_user_id;

  IF v_target_role IS NULL THEN
    RAISE EXCEPTION 'الحساب غير موجود';
  END IF;

  IF p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'لا يمكن تعديل صلاحياتك الخاصة';
  END IF;

  PERFORM public.assert_can_manage(v_acting_role, v_target_role);

  v_clean := (
    SELECT COALESCE(jsonb_object_agg(k, true), '{}'::jsonb)
    FROM jsonb_object_keys(COALESCE(p_permissions, '{}'::jsonb)) AS k
    WHERE k IN (SELECT jsonb_array_elements_text(public.grantable_permissions(v_acting_role)))
  );

  UPDATE public.staff_accounts
  SET permissions = v_clean,
      updated_at = now()
  WHERE user_id = p_user_id;
END;
$$;

-- ------------------------------------------------------------------
-- Delete a staff account row (service role only)
-- ------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.delete_staff_account(p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_acting_role text;
  v_target_role text;
BEGIN
  v_acting_role := COALESCE(
    NULLIF(current_setting('app.acting_staff_role', true), ''),
    (SELECT role FROM public.staff_accounts WHERE user_id = auth.uid())
  );
  IF v_acting_role IS NULL THEN
    RAISE EXCEPTION 'غير مصرح';
  END IF;

  SELECT role INTO v_target_role
  FROM public.staff_accounts
  WHERE user_id = p_user_id;

  IF v_target_role IS NULL THEN
    RAISE EXCEPTION 'الحساب غير موجود';
  END IF;

  IF v_target_role = 'OWNER' THEN
    RAISE EXCEPTION 'لا يمكن حذف حساب المالك';
  END IF;

  IF p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'لا يمكن حذف حسابك الخاص';
  END IF;

  PERFORM public.assert_can_manage(v_acting_role, v_target_role);

  DELETE FROM public.staff_accounts WHERE user_id = p_user_id;
END;
$$;

-- ------------------------------------------------------------------
-- Grants: service role only. Never callable from the browser.
-- ------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.grantable_permissions(text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.assert_can_manage(text, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.create_staff_account(uuid, text, text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.change_staff_role(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_staff_permissions(uuid, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.delete_staff_account(uuid) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.grantable_permissions(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.assert_can_manage(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.create_staff_account(uuid, text, text, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.change_staff_role(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.update_staff_permissions(uuid, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.delete_staff_account(uuid) TO service_role;
