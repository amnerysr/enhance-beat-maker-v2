import { Hono } from "npm:hono";
import { cors } from "npm:hono/cors";
import { logger } from "npm:hono/logger";
import { createClient } from "jsr:@supabase/supabase-js@2.49.8";
import * as kv from "./kv_store.tsx";
import { validateBeatBody } from "./beat_validation.ts";

const app = new Hono();

/** Figma Make legacy path prefix (older deploys only exposed these routes). */
const LEGACY = "/make-server-6d0d77f9";

const MAX_JSON_BYTES = 512_000;
const MIN_PASSWORD_LEN = 8;
const MAX_PASSWORD_LEN = 128;
const SIGNUP_MAX_PER_WINDOW = 5;
const SIGNUP_WINDOW_MS = 15 * 60 * 1000;

const signupHits = new Map<string, number[]>();

function parseAllowedOrigins(): string[] | null {
  const raw = Deno.env.get("ALLOWED_ORIGINS")?.trim();
  if (!raw) return null;
  return raw.split(",").map((s) => s.trim()).filter(Boolean);
}

function corsOrigin(origin: string | undefined): string | undefined {
  const list = parseAllowedOrigins();
  if (!list?.length) return "*";
  if (!origin) return list[0];
  return list.includes(origin) ? origin : undefined;
}

if (Deno.env.get("LOG_REQUESTS") === "true") {
  app.use("*", logger(console.log));
}

app.use("/*", async (c, next) => {
  const origin = c.req.header("Origin");
  if (!origin) return next();
  const resolved = corsOrigin(origin);
  if (resolved === undefined) {
    return c.body("Forbidden", 403);
  }
  return next();
});

app.use(
  "/*",
  cors({
    origin: (origin) => corsOrigin(origin) ?? "",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    exposeHeaders: ["Content-Length"],
    maxAge: 600,
  }),
);

app.use("/*", async (c, next) => {
  if (c.req.method === "GET" || c.req.method === "HEAD") return next();
  const cl = c.req.header("content-length");
  if (cl && Number(cl) > MAX_JSON_BYTES) {
    return c.json({ error: "Request body too large" }, 413);
  }
  return next();
});

// Health check
const healthHandler = (c: { json: (body: unknown) => Response }) =>
  c.json({ status: "ok" });
app.get("/health", healthHandler);
app.get(`${LEGACY}/health`, healthHandler);

async function getAuthUser(authHeader: string | null) {
  if (!authHeader) return null;
  const token = authHeader.split(" ")[1];
  if (!token) return null;
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
  );
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) return null;
  return data.user;
}

function clientIp(c: { req: { header: (n: string) => string | undefined } }): string {
  const xff = c.req.header("x-forwarded-for");
  if (xff) return xff.split(",")[0]?.trim() || "unknown";
  return c.req.header("cf-connecting-ip") || "unknown";
}

function rateLimitSignup(ip: string): boolean {
  const now = Date.now();
  let hits = signupHits.get(ip) ?? [];
  hits = hits.filter((t) => now - t < SIGNUP_WINDOW_MS);
  if (hits.length >= SIGNUP_MAX_PER_WINDOW) return false;
  hits.push(now);
  signupHits.set(ip, hits);
  return true;
}

function isValidEmail(email: string): boolean {
  if (email.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// POST /signup - Create a new user account
const signupHandler = async (c: {
  req: { json: () => Promise<Record<string, unknown>> };
  json: (body: unknown, status?: number) => Response;
}) => {
  try {
    const ip = clientIp(c);
    if (!rateLimitSignup(ip)) {
      return c.json({ error: "Too many sign-up attempts. Try again later." }, 429);
    }

    const body = await c.req.json();
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const name = typeof body.name === "string" ? body.name.trim() : "";

    if (!email || !password) {
      return c.json({ error: "Email and password are required" }, 400);
    }
    if (!isValidEmail(email)) {
      return c.json({ error: "Invalid email address" }, 400);
    }
    if (password.length < MIN_PASSWORD_LEN) {
      return c.json(
        { error: `Password must be at least ${MIN_PASSWORD_LEN} characters` },
        400,
      );
    }
    if (password.length > MAX_PASSWORD_LEN) {
      return c.json({ error: "Password is too long" }, 400);
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );

    const { data, error } = await supabase.auth.admin.createUser({
      email,
      password,
      user_metadata: { name: name || email.split("@")[0] },
      email_confirm: true,
    });

    if (error) {
      console.error("Signup error:", error.message);
      return c.json(
        {
          error:
            "Could not create account. Try again or use a different email address.",
        },
        400,
      );
    }

    return c.json({ user: data.user }, 201);
  } catch (err) {
    console.error("Signup unexpected error:", err);
    return c.json({ error: "An unexpected error occurred during signup" }, 500);
  }
};
app.post("/signup", signupHandler);
app.post(`${LEGACY}/signup`, signupHandler);

// POST /save-beat
const saveBeatHandler = async (c: {
  req: { json: () => Promise<Record<string, unknown>>; header: (name: string) => string | undefined };
  json: (body: unknown, status?: number) => Response;
}) => {
  try {
    const user = await getAuthUser(c.req.header("Authorization"));
    if (!user) {
      return c.json({ error: "Unauthorized: please log in to save beats" }, 401);
    }

    const body = await c.req.json() as Record<string, unknown>;
    const parsed = validateBeatBody(body);
    if (!parsed.ok) {
      return c.json({ error: parsed.message }, 400);
    }

    const { name, tracks, bpm, swing } = parsed.value;

    const beatId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const key = `beat:${user.id}:${beatId}`;

    const beatData = {
      id: beatId,
      userId: user.id,
      name,
      tracks,
      bpm,
      swing,
      createdAt: new Date().toISOString(),
    };

    await kv.set(key, beatData);

    if (Deno.env.get("LOG_REQUESTS") === "true") {
      console.log(`Beat saved: ${key}`);
    }
    return c.json({ beat: beatData }, 201);
  } catch (err) {
    console.error("Save beat error:", err);
    return c.json({ error: "Failed to save beat" }, 500);
  }
};
app.post("/save-beat", saveBeatHandler);
app.post(`${LEGACY}/save-beat`, saveBeatHandler);

// GET /beats
const getBeatsHandler = async (c: {
  req: { header: (name: string) => string | undefined };
  json: (body: unknown, status?: number) => Response;
}) => {
  try {
    const user = await getAuthUser(c.req.header("Authorization"));
    if (!user) {
      return c.json({ error: "Unauthorized: please log in to view beats" }, 401);
    }

    const prefix = `beat:${user.id}:`;
    const beats = await kv.getByPrefix(prefix);

    beats.sort(
      (a: { createdAt?: string }, b: { createdAt?: string }) =>
        new Date(b.createdAt ?? 0).getTime() -
        new Date(a.createdAt ?? 0).getTime(),
    );

    return c.json({ beats });
  } catch (err) {
    console.error("Get beats error:", err);
    return c.json({ error: "Failed to load beats" }, 500);
  }
};
app.get("/beats", getBeatsHandler);
app.get(`${LEGACY}/beats`, getBeatsHandler);

// DELETE /beats/:id
const deleteBeatHandler = async (c: {
  req: { header: (name: string) => string | undefined };
  param: (name: string) => string;
  json: (body: unknown, status?: number) => Response;
}) => {
  try {
    const user = await getAuthUser(c.req.header("Authorization"));
    if (!user) {
      return c.json({ error: "Unauthorized" }, 401);
    }

    const beatId = c.req.param("id");
    const key = `beat:${user.id}:${beatId}`;

    await kv.del(key);

    return c.json({ success: true });
  } catch (err) {
    console.error("Delete beat error:", err);
    return c.json({ error: "Failed to delete beat" }, 500);
  }
};
app.delete("/beats/:id", deleteBeatHandler);
app.delete(`${LEGACY}/beats/:id`, deleteBeatHandler);

// POST /delete-account — remove saved beats then auth user
const deleteAccountHandler = async (c: {
  req: { header: (name: string) => string | undefined };
  json: (body: unknown, status?: number) => Response;
}) => {
  try {
    const user = await getAuthUser(c.req.header("Authorization"));
    if (!user) {
      return c.json({ error: "Unauthorized" }, 401);
    }

    const prefix = `beat:${user.id}:`;
    const beats = await kv.getByPrefix(prefix) as { id?: string }[];
    const keys = beats
      .filter((b) => typeof b?.id === "string")
      .map((b) => `${prefix}${b.id}`);
    if (keys.length) {
      await kv.mdel(keys);
    }

    const admin = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) {
      console.error("deleteUser error:", error.message);
      return c.json({ error: "Could not delete account. Try again or contact support." }, 500);
    }

    return c.json({ success: true });
  } catch (err) {
    console.error("Delete account error:", err);
    return c.json({ error: "Failed to delete account" }, 500);
  }
};
app.post("/delete-account", deleteAccountHandler);
app.post(`${LEGACY}/delete-account`, deleteAccountHandler);

Deno.serve(app.fetch);
