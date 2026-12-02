-- The trigger function uses only built-in now() and NEW, so an empty search_path is safe.
-- This removes the mutable search_path warning without changing trigger behavior.
ALTER FUNCTION public.set_updated_at() SET search_path = '';
