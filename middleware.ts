// Responsibility: request-level hook for API routes. It only disables response caching.
// Supabase session refresh belongs here once authentication is added. Project access is
// NOT checked here; every private route does that through lib/ownership.ts.
import { NextResponse } from "next/server";

export function middleware() {
  const response = NextResponse.next();
  response.headers.set("Cache-Control", "no-store");
  return response;
}

export const config = {
  matcher: "/api/:path*",
};
