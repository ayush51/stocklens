import { type NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@supabase/ssr";

import { clientEnv } from "@/lib/env.client";

/**
 * Refreshes the Supabase session cookie on every request (required for SSR
 * auth) and redirects unauthenticated requests away from the authenticated
 * app shell. This is the first of two auth checks — (app)/layout.tsx
 * re-checks server-side too. See docs/phase-0/06-routes.md §3.
 */
/** Reachable without a session. "/" is matched exactly (see below). */
const PUBLIC_PATHS = [
  "/sign-in",
  "/sign-up",
  "/auth",
  "/pricing",
  "/legal",
  "/robots.txt",
  // These do their own auth (Bearer secret) or accept anonymous browser reports.
  "/api/cron",
  "/api/csp-report",
];

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    clientEnv.NEXT_PUBLIC_SUPABASE_URL,
    clientEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Everything is private unless listed here, so a newly added page is
  // protected by default instead of needing to be remembered in a list.
  const path = request.nextUrl.pathname;
  const isPublic = path === "/" || PUBLIC_PATHS.some((p) => path === p || path.startsWith(`${p}/`));

  if (!isPublic && !user) {
    if (path.startsWith("/api/")) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const signInUrl = request.nextUrl.clone();
    signInUrl.pathname = "/sign-in";
    signInUrl.search = "";
    signInUrl.searchParams.set("next", path);
    return NextResponse.redirect(signInUrl);
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except static assets and image optimization,
     * so the session cookie stays fresh on every navigable route.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
