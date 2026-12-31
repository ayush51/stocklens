import { z } from "zod";

/**
 * Every environment variable the app reads goes through this schema.
 * Fail fast at startup rather than surfacing `undefined` deep in a feature —
 * see docs/phase-0/09-security-model.md §4.
 *
 * SERVER-ONLY. Never import this from a "use client" component — it
 * validates secrets (DATABASE_URL, SUPABASE_SERVICE_ROLE_KEY) that don't
 * exist in the browser bundle and would throw at import time. Client
 * Components that need a public var use @/lib/env.client instead.
 */
const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

  // Prisma / Postgres (Supabase)
  // DATABASE_URL connects as `app_user` (RLS-constrained) — the default
  // client, used for request-scoped queries via src/lib/db/rls.ts#forUser.
  DATABASE_URL: z.string().url(),
  // DIRECT_URL connects as the `postgres` owner role — Prisma CLI only
  // (migrate/introspect/studio), never imported by app runtime code.
  DIRECT_URL: z.string().url(),
  // SERVICE_DATABASE_URL connects as `service_role_app` (BYPASSRLS) — used
  // only by trusted system code (background jobs, seed scripts) that isn't
  // acting on behalf of one specific user's request. See
  // docs/phase-0/04-database-design.md §5 and the rls_and_roles migration.
  SERVICE_DATABASE_URL: z.string().url(),

  // Supabase Auth
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  // Unused by the app (it reaches the database through Prisma); optional so it can be removed from the host.
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional(),

  // Market data (quotes, historical prices, corporate actions, earnings
  // dates) — see src/shared/contracts/market-data-provider.ts. Optional:
  // absent means src/features/market-data/server/get-provider.ts falls back
  // to the fail-closed UnavailableMarketDataProvider rather than crashing
  // the app. Get a free-tier key at https://finnhub.io/register.
  FINNHUB_API_KEY: z.string().min(1).optional(),

  // Provider-level kill switch (instructions.md §13): lets Finnhub be
  // disabled instantly during an incident (rate-limit abuse upstream,
  // a data-quality concern, a cost/quota issue) without removing the
  // actual API key — flipping this back on doesn't require re-entering a
  // secret. Distinct from FINNHUB_API_KEY being absent, which is "never
  // configured" rather than "temporarily disabled."
  MARKET_DATA_PROVIDER_ENABLED: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),

  // Kill switch for the Yahoo Finance chart-API fallback used by
  // getHistoricalPrices when Finnhub's own /stock/candle can't serve a
  // free-tier request. That endpoint is unofficial and undocumented (see
  // src/features/market-data/providers/finnhub/index.ts) — if it ever
  // starts blocking requests, rate-limiting aggressively, or raises a
  // concern not worth carrying, this can be flipped off without a code
  // change or deploy. Defaults on since the fallback is verified working.
  YAHOO_HISTORICALS_FALLBACK_ENABLED: z
    .enum(["true", "false"])
    .default("true")
    .transform((v) => v === "true"),

  // AI-generated filing/financial summaries — see
  // src/shared/contracts/ai-summary-provider.ts. Optional: absent means
  // src/features/ai-summaries/server/get-provider.ts falls back to a
  // fail-closed unavailable provider. Get a free-tier key at
  // https://aistudio.google.com/apikey.
  GEMINI_API_KEY: z.string().min(1).optional(),

  // Verifies that a request to /api/cron/* actually came from Vercel Cron
  // and not an arbitrary caller — Vercel sends this as a Bearer token
  // automatically once a cron job is configured in vercel.json. Optional:
  // absent means the cron routes reject every request (fail closed), so a
  // real refresh only ever happens through the authenticated manual
  // "Refresh now" trigger until this is set.
  CRON_SECRET: z.string().min(1).optional(),

  // Comma-separated Supabase user ids allowed to run actions that write data
  // shared by every user (see src/lib/auth/admin.ts). Unset = nobody can.
  ADMIN_USER_IDS: z.string().optional(),

  // Public origin used in email confirmation links (src/lib/auth/actions.ts).
  // Unset falls back to the request's own origin.
  NEXT_PUBLIC_SITE_URL: z.string().url().optional(),

  // SEC requires every EDGAR request to identify a real contact (see
  // https://www.sec.gov/os/webmaster-faq#developers) — SEC actively blocks
  // User-Agents it judges non-compliant. Every EDGAR-calling provider in
  // this app (filings, XBRL financials, ticker resolution, Signal
  // Convergence's insider-transaction provider) reads this one value, so
  // updating the real contact never requires a code change.
  SEC_EDGAR_USER_AGENT: z.string().min(1).default("StockLens research@stocklens.app"),
});

export type Env = z.infer<typeof envSchema>;

function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}`);
  }

  return parsed.data;
}

// Validated once per process; every module imports this instead of touching
// process.env directly, so a missing/malformed var fails at startup.
export const env = loadEnv();
