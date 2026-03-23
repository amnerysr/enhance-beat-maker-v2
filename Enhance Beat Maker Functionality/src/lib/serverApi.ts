import { projectId } from "/utils/supabase/info";

/** Older Figma Make deploys mounted routes under this path prefix inside the function. */
const LEGACY_PREFIX = "/make-server-6d0d77f9";

/** Default Edge Function folder name from this repo. */
export const DEFAULT_FN = "server";

/** Figma Make often deployed this slug instead of `server`. */
export const FIGMA_FN = "make-server-6d0d77f9";

/** Per-project key so switching VITE_SUPABASE_PROJECT_ID does not reuse another project's URL. */
function cacheStorageKey(): string {
  return `sb_edge_function_base_${projectId}`;
}

function expectedProjectOrigin(): string {
  return `https://${projectId}.supabase.co`;
}

function getCachedBase(): string | null {
  if (typeof sessionStorage === "undefined") return null;
  try {
    return sessionStorage.getItem(cacheStorageKey());
  } catch {
    return null;
  }
}

function setCachedBase(base: string) {
  try {
    sessionStorage.setItem(cacheStorageKey(), base);
  } catch {
    /* ignore quota / private mode */
  }
}

function clearCachedBase() {
  try {
    sessionStorage.removeItem(cacheStorageKey());
  } catch {
    /* ignore */
  }
}

function edgeFunctionBases(): string[] {
  const fromEnv = import.meta.env.VITE_SUPABASE_EDGE_FN?.trim();
  const names = [fromEnv || null, DEFAULT_FN, FIGMA_FN].filter(
    (n): n is string => Boolean(n),
  );
  const unique = [...new Set(names)];
  return unique.map(
    (name) => `https://${projectId}.supabase.co/functions/v1/${name}`,
  );
}

/** First base URL (for debugging / docs). */
export const EDGE_SERVER_BASE = edgeFunctionBases()[0];

type AttemptResult =
  | { kind: "ok"; res: Response }
  | { kind: "failure"; res: Response }
  | { kind: "all404" };

/**
 * Try path + legacy path on one base. Only 2xx updates cache.
 * Non-404 failures (401, 500, …) return as failure (caller may retry other bases).
 */
async function attemptBase(
  base: string,
  path: string,
  init: RequestInit | undefined,
): Promise<AttemptResult> {
  for (const suffix of [path, `${LEGACY_PREFIX}${path}`]) {
    const res = await fetch(`${base}${suffix}`, init);
    if (res.ok) {
      setCachedBase(base);
      return { kind: "ok", res };
    }
    if (res.status === 404) continue;
    return { kind: "failure", res };
  }
  return { kind: "all404" };
}

/**
 * Call the edge function. Caches the working base per project (sessionStorage) only on 2xx.
 * Retries all candidate bases if cached URL is wrong (401/403) or all-404.
 */
export async function edgeFetch(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const bases = edgeFunctionBases();
  const origin = expectedProjectOrigin();

  let cached = getCachedBase();
  if (cached && !cached.startsWith(origin)) {
    clearCachedBase();
    cached = null;
  }

  if (cached) {
    const r = await attemptBase(cached, path, init);
    if (r.kind === "ok") return r.res;
    if (r.kind === "failure") {
      // Wrong cached project or bad route: JWT often 401s; retry full discovery
      if (r.res.status === 401 || r.res.status === 403) {
        clearCachedBase();
      } else {
        return r.res;
      }
    } else {
      clearCachedBase();
    }
  }

  for (const base of bases) {
    const r = await attemptBase(base, path, init);
    if (r.kind === "ok") return r.res;
    if (r.kind === "failure") return r.res;
  }

  return new Response("Not Found", { status: 404 });
}

/** Parse JSON body; on HTML/plain error pages return a safe object + message. */
export async function parseEdgeJson<T extends Record<string, unknown>>(
  res: Response,
): Promise<T> {
  const text = await res.text();
  if (!text.trim()) {
    return {} as T;
  }
  const ct = res.headers.get("content-type") ?? "";
  if (ct.includes("application/json")) {
    try {
      return JSON.parse(text) as T;
    } catch {
      /* fall through */
    }
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    const snippet = text.replace(/\s+/g, " ").slice(0, 160);
    const id = projectId;
    const healthServer = `https://${id}.supabase.co/functions/v1/${DEFAULT_FN}/health`;
    const healthFigma = `https://${id}.supabase.co/functions/v1/${FIGMA_FN}/health`;
    if (res.status === 404) {
      return {
        error:
          `API not found (404). Project ref: ${id}. ` +
          `Open ${healthServer} or ${healthFigma} — one should return {"status":"ok"}. ` +
          `If both 404, deploy from the app folder: npx supabase functions deploy ${DEFAULT_FN}. ` +
          `If only the second URL works, add to .env.local: VITE_SUPABASE_EDGE_FN=${FIGMA_FN} and restart npm run dev.`,
      } as T;
    }
    return {
      error: `Server error (${res.status}). ${snippet || "Non-JSON response"}`,
    } as T;
  }
}
