/*
# Create staff roles and permissions schema for WW MAKWA admin

## 1. Short description
Adds role-based access control tables for the WW MAKWA admin dashboard,
and assigns the existing authenticated user (the business owner) the OWNER role.

## 2. Plain-English explanation
The admin dashboard currently lets any signed-in user do anything. This change
introduces four fixed staff roles (OWNER, DEPUTY, MANAGER, EMPLOYEE) stored in
the database. Authorization is enforced by the database through SECURITY DEFINER
helper functions and RLS policies, never by the browser alone.

## 3. New tables
- `staff_accounts`: one row per signed-in staff member.
  - `user_id` (uuid, primary key, references auth.users, on delete cascade) — the Supabase auth user.
  - `email` (text, not null, unique) — display copy of the auth email.
  - `role` (text, not null, default 'EMPLOYEE') — one of OWNER, DEPUTY, MANAGER, EMPLOYEE.
  - `permissions` (jsonb, not null, default '{}') — per-staff feature flags (see below).
  - `is_active` (boolean, not null, default true) — inactive staff lose dashboard access.
  - `created_at`, `updated_at` (timestamptz).
  - Check constraint: role must be one of the four allowed values.
  - Check constraint: exactly one OWNER at any time (partial unique index).

## 4. Permissions model (staff_accounts.permissions)
Feature flags the server may grant to non-OWNER staff:
- `orders`    — view and update customer orders.
- `services`  — manage services and prices.
- `reviews`   — moderate customer reviews.
- `reports`   — view sales reports.
- `settings`  — edit business settings.
OWNER always implicitly has all permissions. MANAGER cannot receive
`settings` unless the server allows it (server restricts settings management
to OWNER/DEPUTY/MANAGER per role hierarchy — enforced in the edge function).

## 5. Modified tables
None. All existing business data (orders, order_items, services, reviews,
settings, storage) is untouched.

## 6. Security changes
- RLS enabled on `staff_accounts`.
- SELECT granted to `authenticated` (staff list is visible to signed-in staff).
- No INSERT/UPDATE/DELETE grants to anon or authenticated on this table:
  all role changes go through the privileged server function/edge function
  using the service role, so the browser can never edit roles directly.
- SECURITY DEFINER helper functions (search_path locked):
  - `current_staff_role()` returns the calling user's role or NULL.
  - `has_staff_permission(perm text)` returns true only when the caller is
    OWNER (implicit all) or holds that permission flag and is active.
- `anon` and `authenticated` get EXECUTE on the two helper functions (needed
  inside RLS policies). No other privileged functions are exposed.

## 7. OWNER assignment
- Inserts the OWNER row for the existing auth user by email lookup
  (`hishamaltai02@hotmail.com`). Idempotent: only inserts when the user exists
  in auth.users and has no staff row yet. Uses ON CONFLICT DO NOTHING.
- The partial unique index guarantees a single OWNER row at all times.
*/

-- ============ Tables ============

CREATE TABLE IF NOT EXISTS public.staff_accounts (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  role text NOT NULL DEFAULT 'EMPLOYEE'
    CHECK (role IN ('OWNER', 'DEPUTY', 'MANAGER', 'EMPLOYEE')),
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Only one OWNER may exist.
CREATE UNIQUE INDEX IF NOT EXISTS staff_accounts_single_owner
  ON public.staff_accounts ((role)) WHERE (role = 'OWNER');

CREATE INDEX IF NOT EXISTS staff_accounts_role_idx
  ON public.staff_accounts (role);

-- ============ RLS ============

ALTER TABLE public.staff_accounts ENABLE ROW LEVEL SECURITY;

GRANT SELECT ON public.staff_accounts TO authenticated;

DROP POLICY IF EXISTS "staff_read" ON public.staff_accounts;
CREATE POLICY "staff_read" ON public.staff_accounts
  FOR SELECT TO authenticated
  USING (is_active = true);

-- No INSERT/UPDATE/DELETE grants or policies on purpose:
-- role changes happen only via the server (service role bypasses RLS).

-- ============ Helper functions ============

CREATE OR REPLACE FUNCTION public.current_staff_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.staff_accounts
  WHERE user_id = auth.uid() AND is_active = true;
$$;

CREATE OR REPLACE FUNCTION public.has_staff_permission(perm text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.staff_accounts
    WHERE user_id = auth.uid()
      AND is_active = true
      AND (
        role = 'OWNER'
        OR (permissions ? perm)
      )
  );
$$;

REVOKE EXECUTE ON FUNCTION public.current_staff_role() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.has_staff_permission(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_staff_role() TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_staff_permission(text) TO authenticated;

-- ============ OWNER assignment (existing auth user only) ============

INSERT INTO public.staff_accounts (user_id, email, role)
SELECT u.id, u.email, 'OWNER'
FROM auth.users u
WHERE u.email = 'hishamaltai02@hotmail.com'
ON CONFLICT (user_id) DO NOTHING;
