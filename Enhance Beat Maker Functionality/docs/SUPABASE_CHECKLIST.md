# Supabase dashboard checklist (security)

Apply these in the [Supabase Dashboard](https://supabase.com/dashboard) for your project.

## Database

1. **Run the migration** in [`supabase/migrations/20250322120000_kv_store_revoke_public.sql`](../supabase/migrations/20250322120000_kv_store_revoke_public.sql) (via SQL Editor or `supabase db push`) so `kv_store` is not exposed to `anon` / `authenticated` clients.
2. **Verify**: In Table Editor → `kv_store` → confirm RLS is enabled and the anon key cannot `select` rows (test with REST or a minimal client using only the anon key).

## Authentication

1. **Password strength**: Under Authentication → Providers → Email, set minimum password length to **at least 8** (aligned with the Edge `/signup` handler).
2. **CAPTCHA / bot protection**: Enable **Signup protection** (e.g. Turnstile or hCaptcha) if your plan supports it, to reduce automated signups against `/signup`.
3. **Email**: Configure SMTP or Supabase’s mail settings so confirmation and reset flows match your product.

## Edge Functions

1. **Secrets**: Ensure `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are set for the function. Never commit the service role key to the frontend repo.
2. **`ALLOWED_ORIGINS`**: Set to a comma-separated list of your real site origins (e.g. `https://yourdomain.com,https://www.yourdomain.com`). Local dev can omit this to allow `*` (see server code). **Production should use an explicit allowlist.**
3. **`LOG_REQUESTS`**: Set to `true` only when debugging; leave unset or `false` in production to avoid verbose request logs.
4. **Deploy** the `server` function after code changes:  
   `npx supabase functions deploy server`

## Optional

- Review **Auth → Rate limits** and project **Network restrictions** if you expect abuse.
- Sign the Supabase **Data Processing Agreement** if you need GDPR-aligned paperwork for EU users.
