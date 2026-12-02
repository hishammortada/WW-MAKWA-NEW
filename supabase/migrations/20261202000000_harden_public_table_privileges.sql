-- Harden public API table privileges without changing existing rows or RLS policies.
-- Customer ordering/reviews remain available to anon through their existing INSERT grants.
-- Staff order status updates remain available only on the status column.

REVOKE TRUNCATE, REFERENCES, TRIGGER, MAINTAIN
ON TABLE public.orders, public.order_items, public.reviews, public.services,
          public.settings, public.user_roles, public.user_permissions
FROM anon, authenticated;

-- The browser must not be able to rewrite customer/order totals or order details.
REVOKE UPDATE ON TABLE public.orders FROM authenticated;
GRANT UPDATE (status) ON TABLE public.orders TO authenticated;
REVOKE UPDATE ON TABLE public.order_items FROM authenticated;

-- Role and permission mutations are performed only by the authenticated
-- manage-users Edge Function using its server-side admin client.
-- Keep SELECT grants; existing RLS policies continue to limit visible rows.
REVOKE INSERT, UPDATE, DELETE
ON TABLE public.user_roles, public.user_permissions
FROM anon, authenticated;

-- Public users can submit reviews and orders, but must not edit/delete them.
REVOKE UPDATE, DELETE
ON TABLE public.orders, public.order_items, public.reviews
FROM anon;

-- Keep service-role access intact; it is not included in the revocations above.
