import type { NextConfig } from "next";

/**
 * Security headers. The CSP below is ENFORCED (it used to be report-only, which
 * blocked nothing). It locks down the cheap, low-risk things: no plugins, no
 * changing the page's base URL, forms may only post back to this site, no
 * framing, and the page may only talk to this site and Supabase. Inline
 * scripts/styles are still allowed because Next's own bootstrap, the theme
 * script and the chart styles are inline; the nonce-based policy that removes
 * that allowance is a separate, report-only-first step.
 *
 * Supabase is the only external origin the browser talks to — every other
 * API (Finnhub, SEC EDGAR, Yahoo, Gemini) is called server-side.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self' https://*.supabase.co",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "upgrade-insecure-requests",
  "report-uri /api/csp-report",
].join("; ");

const isProd = process.env.NODE_ENV === "production";

const SECURITY_HEADERS = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  // Dev needs eval/HTTP for hot reload, so the policy is production-only.
  ...(isProd ? [{ key: "Content-Security-Policy", value: CSP }] : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // The app uses no <Image>; turning the optimizer off removes /_next/image as an attack surface.
  images: { unoptimized: true },
  async headers() {
    return [{ source: "/(.*)", headers: SECURITY_HEADERS }];
  },
};

export default nextConfig;
