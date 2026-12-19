import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getAuthErrorMessage } from "@/lib/auth-errors";
import { middleware } from "@/middleware";

type SetAll = (cookies: Array<{ name: string; value: string; options: object }>) => void;
const session = vi.hoisted(() => ({ isLoggedIn: false, isRefreshed: false }));
vi.mock("@/lib/supabase/env", () => ({ getSupabaseEnv: () => ({ url: "http://auth.test", publishableKey: "key" }) }));
vi.mock("@supabase/ssr", () => ({
  createServerClient: (_url: string, _key: string, { cookies }: { cookies: { setAll: SetAll } }) => ({
    auth: {
      getClaims: async () => {
        if (session.isRefreshed) cookies.setAll([{ name: "session", value: "new", options: { path: "/" } }]);
        return { data: session.isLoggedIn ? { claims: { sub: "user" } } : null, error: null };
      },
    },
  }),
}));

const visit = (path: string) => middleware(new NextRequest(`http://localhost${path}`));
const PRIVATE_PAGES = ["/dashboard", "/confirm-age", "/project/new", "/project/1/dashboard", "/project/1/upload", "/project/1/analysing"];

beforeEach(() => Object.assign(session, { isLoggedIn: false, isRefreshed: false }));

describe("middleware", () => {
  it.each(PRIVATE_PAGES)("sends visitors from %s to /login", async (path) => {
    const response = await visit(path);
    expect(response.headers.get("location")).toBe("http://localhost/login");
  });

  it.each(["/api", "/api/projects", "/api/uploads/preview", "/api/share/1"])("answers 401 on %s", async (path) => {
    const response = await visit(path);
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({ error: { code: "UNAUTHORIZED" } });
  });

  it.each(["/", "/login", "/signup", "/privacy", "/terms", "/cookies", "/sample-data/calendar.csv", "/auth/callback", "/review/1"])("leaves %s open to visitors", async (path) => {
    expect((await visit(path)).headers.get("x-middleware-next")).toBe("1");
  });

  it("lets users in, and away from the login and signup pages", async () => {
    session.isLoggedIn = true;
    for (const path of [...PRIVATE_PAGES, "/api/projects", "/"]) {
      expect((await visit(path)).headers.get("x-middleware-next")).toBe("1");
    }
    for (const path of ["/login", "/signup"]) {
      expect((await visit(path)).headers.get("location")).toBe("http://localhost/dashboard");
    }
  });

  it("keeps refreshed cookies when it redirects, and never allows caching", async () => {
    Object.assign(session, { isLoggedIn: true, isRefreshed: true });
    for (const path of ["/login", "/dashboard"]) {
      const response = await visit(path);
      expect(response.cookies.get("session")?.value).toBe("new");
      expect(response.headers.get("cache-control")).toContain("no-store");
    }
  });
});

describe("authentication errors", () => {
  it("explains known failures and hides the rest", () => {
    expect(getAuthErrorMessage({ code: "invalid_credentials" })).toMatch(/incorrect/);
    expect(getAuthErrorMessage({ code: "email_not_confirmed" })).toMatch(/Confirm your email/);
    expect(getAuthErrorMessage({ status: 429 })).toMatch(/Too many attempts/);
    expect(getAuthErrorMessage({ name: "AuthRetryableFetchError", status: 0 })).toMatch(/couldn’t be reached/);
    expect(getAuthErrorMessage(new Error("secret detail"))).toBe("Something went wrong on our side. Try again in a moment.");
    expect(getAuthErrorMessage({ code: "constructor" })).toMatch(/Something went wrong/);
  });
});
