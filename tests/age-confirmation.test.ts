import { NextRequest } from "next/server";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { POST as confirmAge } from "@/app/api/age-confirmation/route";
import { POST as runAnalysis } from "@/app/api/analysis/route";
import { GET as getProject } from "@/app/api/projects/[projectId]/route";
import { POST as createProject } from "@/app/api/projects/route";
import { POST as upload } from "@/app/api/uploads/route";
import DashboardPage from "@/app/dashboard/page";
import TermsPage from "@/app/terms/page";
import { AgeCheckbox } from "@/components/auth/age-checkbox";
import { PRIVACY_NOTICE_VERSION, TERMS_VERSION } from "@/lib/constants";
import { requirePageOwner } from "@/lib/ownership";
import { signUpAdult } from "@/lib/sign-up";
import { createFakeSupabase, OTHER_USER_ID, USER_ID } from "./helpers/fake-supabase";

const db = vi.hoisted(() => ({ client: null as unknown }));
vi.mock("@/lib/supabase/env", () => ({ getSupabaseEnv: () => ({}) }));
vi.mock("@/lib/supabase/server", () => ({ createServerSupabaseClient: () => db.client }));
vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    throw new Error(`redirect ${path}`);
  },
}));

const PROJECT = "11111111-1111-4111-8111-111111111111";
const VALID = { ageConfirmed: true, privacyNoticeVersion: PRIVACY_NOTICE_VERSION, termsVersion: TERMS_VERSION };
let tables: Parameters<typeof createFakeSupabase>[0];

beforeEach(() => {
  vi.spyOn(console, "info").mockImplementation(() => {});
  tables = {
    projects: [{ id: PROJECT, user_id: USER_ID, year: 2026, status: "draft" }],
    shared_reviews: [{ project_id: PROJECT, share_id: PROJECT }],
    age_confirmations: [],
  };
  db.client = createFakeSupabase(tables);
});

const post = (body: object) => new NextRequest("http://localhost/api", { method: "POST", body: JSON.stringify(body) });
const context = { params: Promise.resolve({ projectId: PROJECT }) };
const load = () => getProject(new NextRequest("http://localhost/api"), context);

describe("signup", () => {
  const input = { email: "a@example.com", password: "long-enough", origin: "http://localhost" };

  it("is blocked without the confirmation", async () => {
    const signUp = vi.fn();
    await expect(signUpAdult({ signUp }, { ...input, isAdult: false })).rejects.toThrow("Age not confirmed");
    expect(signUp).not.toHaveBeenCalled();
  });

  it("sends only the confirmation and the document versions", async () => {
    const signUp = vi.fn();
    await signUpAdult({ signUp }, { ...input, isAdult: true });
    expect(signUp.mock.calls[0][0].options.data).toEqual({
      age_confirmed: true,
      privacy_notice_version: PRIVACY_NOTICE_VERSION,
      terms_version: TERMS_VERSION,
    });
  });

  it("shows a required checkbox with both links, and terms that say 18+", () => {
    const html = renderToStaticMarkup(createElement(AgeCheckbox, { isChecked: false, onChange: () => {} }));
    expect(html).toContain("I confirm that I am 18 years of age or older.");
    expect(html).toMatch(/<input[^>]*required/);
    expect(html).toContain('href="/privacy"');
    expect(html).toContain('href="/terms"');
    expect(renderToStaticMarkup(createElement(TermsPage))).toContain("available only to users aged 18 or older");
  });
});

describe("dashboard", () => {
  it("shows a new user an empty state, not an error", async () => {
    tables.projects = [{ id: PROJECT, user_id: OTHER_USER_ID, title: "Not yours", year: 2026 }];
    tables.age_confirmations = [{ user_id: USER_ID, age_confirmed: true }];
    const html = renderToStaticMarkup(await DashboardPage());
    expect(html).toContain("Create your first review");
    expect(html).not.toContain("Not yours");
  });

  it("sends a user with no confirmation row to the age page", async () => {
    await expect(DashboardPage()).rejects.toThrow("redirect /confirm-age");
  });
});

describe("database errors during the age check", () => {
  const failWith = (code: string) => {
    const query = {
      select: () => query,
      eq: () => query,
      maybeSingle: async () => ({ data: null, error: { code, message: "real message" } }),
    };
    db.client = { ...createFakeSupabase(tables), from: () => query };
    return vi.spyOn(console, "error").mockImplementation(() => {});
  };

  it("treats PGRST116 as not confirmed", async () => {
    failWith("PGRST116");
    await expect(requirePageOwner()).rejects.toThrow("redirect /confirm-age");
  });

  it("logs any other error and never lets the user in", async () => {
    const log = failWith("42501");
    await expect(requirePageOwner()).rejects.toMatchObject({ code: "42501" });
    expect(String(log.mock.calls[0][0])).toMatch(/42501.*real message/);
  });
});

describe("existing users who have not confirmed", () => {
  it("cannot reach data, uploads, analysis or private pages", async () => {
    const form = new FormData();
    form.set("projectId", PROJECT);
    const responses = [
      await load(),
      await createProject(post({ title: "x", year: 2026, focus: "both" }), {}),
      await upload(new NextRequest("http://localhost/api", { method: "POST", body: form }), {}),
      await runAnalysis(post({ projectId: PROJECT }), {}),
    ];
    for (const response of responses) {
      expect(response.status).toBe(403);
      expect(await response.json()).toMatchObject({ error: { code: "AGE_NOT_CONFIRMED" } });
    }
    await expect(requirePageOwner()).rejects.toThrow("redirect /confirm-age");
  });

  it("get access after confirming, for their own account only", async () => {
    // A user ID in the request must be ignored.
    const response = await confirmAge(post({ ...VALID, userId: OTHER_USER_ID, user_id: OTHER_USER_ID }), {});
    expect(response.status).toBe(200);
    expect(tables.age_confirmations).toEqual([
      {
        user_id: USER_ID,
        age_confirmed: true,
        privacy_notice_version: PRIVACY_NOTICE_VERSION,
        terms_version: TERMS_VERSION,
      },
    ]);
    expect((await load()).status).toBe(200);
    expect(await requirePageOwner()).toMatchObject({ userId: USER_ID });
  });

  it.each([
    ["no answer", { ...VALID, ageConfirmed: undefined }],
    ["under 18", { ...VALID, ageConfirmed: false }],
    ["text instead of true", { ...VALID, ageConfirmed: "true" }],
    ["old terms", { ...VALID, termsVersion: "2020-01-01" }],
  ])("cannot confirm with %s", async (_name, body) => {
    expect((await confirmAge(post(body), {})).status).toBe(400);
    expect(tables.age_confirmations).toEqual([]);
  });

  it("must be logged in to confirm", async () => {
    db.client = createFakeSupabase(tables, null);
    expect((await confirmAge(post(VALID), {})).status).toBe(401);
    await expect(requirePageOwner()).rejects.toThrow("redirect /login");
  });
});
