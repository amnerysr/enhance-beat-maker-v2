-- Lock down kv_store: Edge Functions use the service role, which bypasses RLS.
-- Anonymous and authenticated clients must not access this table directly.

ALTER TABLE IF EXISTS public.kv_store ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.kv_store FROM anon;
REVOKE ALL ON TABLE public.kv_store FROM authenticated;
