# Super Beats (beat maker)

Vite + React drum sequencer with Supabase Auth, saved beats, and a Supabase Edge Function (`server`).

## Environment variables

Copy [`.env.example`](.env.example) to `.env.local` for development.

| Variable | Required | Description |
|----------|----------|-------------|
| `VITE_SUPABASE_PROJECT_ID` | Yes | Supabase project ref (Dashboard → Settings → API). |
| `VITE_SUPABASE_ANON_KEY` | Yes | Supabase anon (public) key. |
| `VITE_SUPABASE_EDGE_FN` | No | Edge Function name if not `server` (e.g. legacy Figma slug). |
| `VITE_SITE_URL` | Build / SEO | Public site URL with no trailing slash (canonical, OG URLs, `robots.txt` / `sitemap.xml`). Defaults to `http://localhost:5173` in dev. **Set in production builds** (e.g. `https://yourdomain.com`). |

Production `npm run build` **fails** if `VITE_SUPABASE_PROJECT_ID` or `VITE_SUPABASE_ANON_KEY` is missing.

## Scripts

```bash
npm install
npm run dev
npm run build
```

## Deploying the Edge Function

From this directory:

```bash
npx supabase functions deploy server
```

Configure secrets and CORS as described in [`docs/SUPABASE_CHECKLIST.md`](docs/SUPABASE_CHECKLIST.md).

## Deploying the static app

Build with production env vars, then upload `dist/` to your host.

- **Vercel**: [`vercel.json`](vercel.json) sets security headers.
- **Netlify**: [`public/_headers`](public/_headers) is copied to `dist/` and applies the same header set.

Adjust CSP in those files if you add new third-party scripts or origins.

## Privacy & data

See the in-app **Privacy** page (`#privacy`) for user-facing policy and account deletion (removes saved beats and the auth user via the Edge Function).
