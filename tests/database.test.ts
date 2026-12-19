// Runs the real migrations in an in-process PostgreSQL, so the rules are tested where they are enforced.
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { beforeAll, describe, expect, it } from "vitest";

// What Supabase provides: its roles, default permissions, auth.users and auth.uid().
const SUPABASE = `
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth;
create table auth.users (
  id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb,
  created_at timestamptz default now()
);
create function auth.uid() returns uuid language sql stable as
  'select (nullif(current_setting(''request.jwt.claims'', true), '''')::json->>''sub'')::uuid';
grant usage on schema auth, public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;`;

const MIGRATIONS = "supabase/migrations";
const AGE_MIGRATION = "005_age_confirmation.sql";
const read = (name: string) => readFileSync(`${MIGRATIONS}/${name}`, "utf8");
const ADULT = { age_confirmed: true, privacy_notice_version: "v1", terms_version: "v1" };
const db = new PGlite();
let existing: string;
let existingProject: string;
let adult: string;
let adultProject: string;

const signUp = async (data: object | null) =>
  (await db.query<{ id: string }>("insert into auth.users (raw_user_meta_data) values ($1) returning id", [data])).rows[0].id;

/** Runs SQL the way the Supabase API does for a logged-in user, or for a visitor. */
const as = <Row>(userId: string | null, sql: string, params: unknown[] = []) =>
  db.transaction(async (transaction) => {
    await transaction.exec(`set local role ${userId ? "authenticated" : "anon"}`);
    await transaction.query("select set_config('request.jwt.claims', $1, true)", [userId ? JSON.stringify({ sub: userId }) : ""]);
    return (await transaction.query<Row>(sql, params)).rows;
  });

const CREATE_PROJECT = "insert into projects (title, year, focus, user_id) values ('x', 2026, 'both', $1) returning id";
const CONFIRM = `insert into age_confirmations (user_id, age_confirmed, age_confirmed_at, privacy_notice_version, terms_version)
  values ($1, $2, '2000-01-01', 'v1', 'v1')`;

beforeAll(async () => {
  await db.exec(SUPABASE);
  for (const name of readdirSync(MIGRATIONS).sort()) {
    if (name !== AGE_MIGRATION) await db.exec(read(name));
  }
  // An account and project from before the age rule existed.
  existing = await signUp(null);
  existingProject = (await as<{ id: string }>(existing, CREATE_PROJECT, [existing]))[0].id;
  await db.query(
    `with source as (
       insert into data_sources (project_id, kind, format, file_name) values ($1, 'career', 'csv', 'x') returning id
     ) insert into career_reviews (project_id, data_source_id, status) select $1, id, 'complete' from source`,
    [existingProject],
  );
  // Twice, to prove it is safe to run again.
  await db.exec(read(AGE_MIGRATION));
  await db.exec(read(AGE_MIGRATION));
  adult = await signUp(ADULT);
  adultProject = (await as<{ id: string }>(adult, CREATE_PROJECT, [adult]))[0].id;
}, 60_000);

describe("signing up directly with Supabase", () => {
  it.each([
    ["nothing", null],
    ["false", { ...ADULT, age_confirmed: false }],
    ["text instead of true", { ...ADULT, age_confirmed: "true" }],
    ["no document versions", { age_confirmed: true }],
  ])("creates no account when sent %s", async (_name, data) => {
    const count = async () => (await db.query("select id from auth.users")).rows.length;
    const before = await count();
    await expect(signUp(data)).rejects.toThrow();
    expect(await count()).toBe(before);
  });

  it("stores the confirmation with the database's own time, and nothing else", async () => {
    const [row] = await as<Record<string, unknown>>(adult, "select * from age_confirmations");
    expect(row).toEqual({
      user_id: adult,
      age_confirmed: true,
      age_confirmed_at: expect.any(Date),
      privacy_notice_version: "v1",
      terms_version: "v1",
    });
  });
});

describe("a brand-new account", () => {
  it("has its confirmation row, an empty project list, and can create a project", async () => {
    const fresh = await signUp(ADULT);
    expect(await as(fresh, "select age_confirmed from age_confirmations")).toEqual([{ age_confirmed: true }]);
    expect(await as(fresh, "select id, title, year from projects where user_id = $1", [fresh])).toEqual([]);
    expect(await as(fresh, CREATE_PROJECT, [fresh])).toHaveLength(1);
  });
});

describe("accounts from before the age rule", () => {
  it("reach nothing until they confirm, then get their data back", async () => {
    const find = () => as<{ id: string }>(existing, "select id from projects");
    const findReviews = () => as(existing, "select project_id from career_reviews");
    expect(await find()).toEqual([]);
    expect(await findReviews()).toEqual([]);
    await expect(as(existing, CREATE_PROJECT, [existing])).rejects.toThrow(/row-level security/);
    await expect(
      as(existing, "insert into data_sources (project_id, kind, format, file_name) values ($1, 'journal', 'csv', 'x')", [existingProject]),
    ).rejects.toThrow(/row-level security/);

    await expect(as(existing, CONFIRM, [existing, false])).rejects.toThrow(/check constraint/);
    await as(existing, CONFIRM, [existing, true]);
    expect(await find()).toEqual([{ id: existingProject }]);
    expect(await findReviews()).toEqual([{ project_id: existingProject }]);
    const [{ year }] = await as<{ year: number }>(
      existing, "select extract(year from age_confirmed_at)::int as year from age_confirmations",
    );
    expect(year).toBeGreaterThan(2000);
  });
});

describe("isolation", () => {
  it("lets users read and change only their own confirmation", async () => {
    const stranger = await signUp(ADULT);
    expect(await as(stranger, "select user_id from age_confirmations")).toEqual([{ user_id: stranger }]);
    expect(await as(stranger, "update age_confirmations set terms_version = 'v2' returning user_id")).toEqual([{ user_id: stranger }]);
    expect(await as(adult, "select terms_version from age_confirmations")).toEqual([{ terms_version: "v1" }]);
    await expect(as(stranger, "update age_confirmations set user_id = $1", [existing])).rejects.toThrow();
    await expect(as(stranger, "delete from age_confirmations")).rejects.toThrow(/permission denied/);
    await expect(as(null, "select * from age_confirmations")).rejects.toThrow(/permission denied/);
  });

  it("does not let one user confirm for another", async () => {
    await db.exec("alter table auth.users disable trigger require_age_confirmation");
    const unconfirmed = await signUp(null);
    await db.exec("alter table auth.users enable trigger require_age_confirmation");
    await expect(as(adult, CONFIRM, [unconfirmed, true])).rejects.toThrow(/row-level security/);
  });

  it("still keeps confirmed users out of each other's projects", async () => {
    expect(await as(adult, "select id from projects")).toEqual([{ id: adultProject }]);
    await expect(
      as(adult, "insert into chat_messages (project_id, role, content) values ($1, 'user', 'x')", [existingProject]),
    ).rejects.toThrow(/row-level security/);
  });

  // career_reviews has no age policy of its own: its ownership policy looks up projects, which has one.
  it("has row level security and the age rule on every table", async () => {
    const { rows } = await db.query(
      `select relname from pg_class c where relnamespace = 'public'::regnamespace and relkind = 'r' and (
         not relrowsecurity or (relname not in ('age_confirmations', 'career_reviews') and not exists (
           select 1 from pg_policy where polrelid = c.oid and not polpermissive)))`,
    );
    expect(rows).toEqual([]);
  });
});

describe("project_coverage", () => {
  const coverage = (userId: string | null, projectId: string) =>
    as<{ month: string | null; entries: number }>(userId, "select * from project_coverage($1) order by month", [projectId]);

  it("counts entries by month without career data, and only for the project's owner", async () => {
    const addSource = async (kind: string, dates: Array<string | null>) => {
      const [{ id }] = await as<{ id: string }>(
        adult, "insert into data_sources (project_id, kind, format, file_name) values ($1, $2, 'csv', 'x') returning id", [adultProject, kind],
      );
      for (const date of dates) {
        await as(
          adult,
          "insert into normalized_records (project_id, data_source_id, source_row, occurred_on, title) values ($1, $2, 1, $3, 'x')",
          [adultProject, id, date],
        );
      }
    };
    await addSource("calendar", ["2026-01-05", "2026-01-31", "2026-03-01", null]);
    await addSource("career", ["2026-06-01"]);

    expect(await coverage(adult, adultProject)).toEqual([
      { month: "2026-01", entries: 2 },
      { month: "2026-03", entries: 1 },
      { month: null, entries: 1 },
    ]);
    expect(await coverage(existing, adultProject)).toEqual([]);
    await expect(coverage(null, adultProject)).rejects.toThrow(/permission denied/);
  });
});

describe("indexes", () => {
  it("cover project and date lookups, and the efficiency migration can run again", async () => {
    await db.exec(read("006_efficiency.sql"));
    const { rows } = await db.query<{ indexdef: string }>("select indexdef from pg_indexes where schemaname = 'public'");
    const definitions = rows.map(({ indexdef }) => indexdef).join("\n");
    for (const index of [
      "projects USING btree (user_id, created_at DESC)",
      "data_sources USING btree (project_id, created_at)",
      "normalized_records USING btree (project_id, occurred_on)",
      "insights USING btree (project_id)",
      "insight_evidence USING btree (project_id)",
      "chat_messages USING btree (project_id, created_at)",
    ]) {
      expect(definitions).toContain(index);
    }
  });
});
