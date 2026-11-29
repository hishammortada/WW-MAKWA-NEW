/*
# Tighten anon grants (least privilege)

1. Why
   The platform granted broader privileges to `anon` than the app needs.
   RLS policies already block the unwanted operations, but we tighten the
   GRANTs to match the intended surface so defense-in-depth holds.

2. Changes
   - orders: anon may only INSERT (place orders). Revoke SELECT/UPDATE/DELETE from anon.
   - order_items: anon may only INSERT. Revoke SELECT/UPDATE/DELETE from anon.
   - reviews: anon may SELECT (approved) and INSERT. Revoke UPDATE/DELETE from anon.
   - services: anon may SELECT only. Revoke INSERT/UPDATE/DELETE from anon.
   - settings: anon may SELECT only. Revoke INSERT/UPDATE/DELETE from anon.
   - authenticated keeps its CRUD grants on all tables.
*/
REVOKE SELECT, UPDATE, DELETE ON orders FROM anon;
REVOKE SELECT, UPDATE, DELETE ON order_items FROM anon;
REVOKE UPDATE, DELETE ON reviews FROM anon;
REVOKE INSERT, UPDATE, DELETE ON services FROM anon;
REVOKE INSERT, UPDATE, DELETE ON settings FROM anon;

GRANT INSERT ON orders TO anon;
GRANT INSERT ON order_items TO anon;
GRANT SELECT, INSERT ON reviews TO anon;
GRANT SELECT ON services TO anon;
GRANT SELECT ON settings TO anon;
