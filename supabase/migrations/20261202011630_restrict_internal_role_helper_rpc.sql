-- These helpers are only called internally by other SECURITY DEFINER helpers.
-- They are not used directly by the browser or by RLS policies.
-- Keep their owner-level EXECUTE rights while removing the public RPC surface.
REVOKE EXECUTE ON FUNCTION public.current_user_role() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.is_deputy() FROM PUBLIC, anon, authenticated;
