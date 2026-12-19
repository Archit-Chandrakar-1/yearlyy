// Responsibility: opened from the confirmation email. Logs the user in and opens the dashboard.
import { NextResponse, type NextRequest } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const { error } = await createServerSupabaseClient().auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL("/dashboard", request.url));
  }
  // A code means Supabase accepted the link, but it only logs in the browser that signed up.
  return NextResponse.redirect(new URL(`/login?confirmation=${code ? "opened" : "failed"}`, request.url));
}
