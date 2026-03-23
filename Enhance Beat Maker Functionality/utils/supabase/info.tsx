/**
 * Supabase config from environment only (no embedded defaults).
 * Production builds require VITE_SUPABASE_PROJECT_ID and VITE_SUPABASE_ANON_KEY (enforced in vite.config).
 * Local dev: copy .env.example to .env.local and fill values.
 */

const projectId = (import.meta.env.VITE_SUPABASE_PROJECT_ID ?? "").trim();
const publicAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? "").trim();

export { projectId, publicAnonKey };

export const isSupabaseConfigured = Boolean(projectId && publicAnonKey);
