// Responsibility: refreshes the Supabase session on every request, sends visitors who are not
// logged in to /login, and keeps logged-in users away from the login and signup pages.
// Project access is NOT checked here; every private route does that through lib/ownership.ts.
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabaseEnv } from "@/lib/supabase/env";
import type { ApiErrorBody } from "@/lib/types";

const PRIVATE_PATHS = /^\/(api|confirm-age|dashboard|project)(\/|$)/;
const AUTH_PATHS = /^\/(login|signup)\/?$/;

export async function middleware(request: NextRequest) {
  const env = getSupabaseEnv();
  let response = NextResponse.next({ request });
  let isLoggedIn = false;

  if (env) {
    const supabase = createServerClient(env.url, env.publishableKey, {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (changes) => {
          // The page or route reads the request's cookies; the browser gets the response's.
          for (const { name, value } of changes) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of changes) response.cookies.set(name, value, options);
        },
      },
    });
    // Refreshes an expired session and verifies the token's signature.
    const { data } = await supabase.auth.getClaims();
    isLoggedIn = data !== null;
  }

  const path = request.nextUrl.pathname;
  let blocked: NextResponse | null = null;
  if (!isLoggedIn && PRIVATE_PATHS.test(path)) {
    const body: ApiErrorBody = { error: { code: "UNAUTHORIZED", message: "Log in to continue" } };
    blocked = path.startsWith("/api")
      ? NextResponse.json(body, { status: 401 })
      : NextResponse.redirect(new URL("/login", request.url));
  } else if (isLoggedIn && AUTH_PATHS.test(path)) {
    blocked = NextResponse.redirect(new URL("/dashboard", request.url));
  }
  if (blocked) {
    // Keep any session cookies that were just refreshed or cleared.
    for (const cookie of response.cookies.getAll()) blocked.cookies.set(cookie);
    response = blocked;
  }

  // Responses depend on who is logged in, so nothing in between may cache them.
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}

export const config = {
  // Everything except build output and the static files in public/ and app/. API paths are always
  // included, whatever they end in.
  matcher: ["/api/:path*", "/((?!_next/static|_next/image|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|txt|xml)$).*)"],
};
