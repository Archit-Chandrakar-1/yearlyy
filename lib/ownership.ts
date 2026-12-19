// Responsibility: the only place that decides who is logged in, whether they confirmed they are
// 18 or older, and who owns a project. Row level security enforces the same rules in the database
// (supabase/migrations/004_auth.sql and 005_age_confirmation.sql).
import "server-only";
import { redirect } from "next/navigation";
import { ApiError, logDatabaseError } from "@/lib/api-response";
import { PRIVACY_NOTICE_VERSION, TERMS_VERSION } from "@/lib/constants";
import { getSupabaseEnv } from "@/lib/supabase/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface Owner {
  /** The Supabase Auth user ID, the same value as auth.uid() in the database. */
  userId: string;
  email: string;
}

/** The logged-in user, or null. The session token's signature is verified, not just read. */
export async function getOwner(): Promise<Owner | null> {
  // Public pages still work before the app is set up.
  if (!getSupabaseEnv()) return null;
  const { data } = await createServerSupabaseClient().auth.getClaims();
  return data ? { userId: data.claims.sub, email: data.claims.email ?? "" } : null;
}

/** The logged-in user, or throws 401. Their age may not be confirmed, so never give them data. */
export async function requireLogin(): Promise<Owner> {
  const owner = await getOwner();
  if (!owner) throw new ApiError("UNAUTHORIZED", "Log in to continue");
  return owner;
}

/** PostgREST’s code for "expected one row". Without exactly one row, nothing is confirmed. */
const NOT_ONE_ROW = "PGRST116";

/** False if there is no row, as for accounts made before the age rule. Other failures throw. */
export async function hasConfirmedAge({ userId }: Owner): Promise<boolean> {
  const { data, error } = await createServerSupabaseClient()
    .from("age_confirmations")
    .select("age_confirmed")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) {
    logDatabaseError("age_confirmations.select", error);
    if (error.code === NOT_ONE_ROW) return false;
    throw error;
  }
  return data?.age_confirmed === true;
}

/** Records that the user is 18 or older. The database sets the time. */
export async function confirmAge({ userId }: Owner): Promise<void> {
  const { error } = await createServerSupabaseClient().from("age_confirmations").upsert({
    user_id: userId,
    age_confirmed: true,
    privacy_notice_version: PRIVACY_NOTICE_VERSION,
    terms_version: TERMS_VERSION,
  });
  if (error) {
    logDatabaseError("age_confirmations.upsert", error);
    throw error;
  }
}

/**
 * Identifies an adult caller, or throws 401 or 403. Every private route starts with this. It does
 * not prove access to any project.
 */
export async function requireOwner(): Promise<Owner> {
  const owner = await requireLogin();
  if (!(await hasConfirmedAge(owner))) {
    throw new ApiError("AGE_NOT_CONFIRMED", "Confirm that you are 18 or older to continue");
  }
  return owner;
}

/** The same check for pages: opens the login or age page instead of throwing. */
export async function requirePageOwner(): Promise<Owner> {
  const owner = await getOwner();
  if (!owner) redirect("/login");
  if (!(await hasConfirmedAge(owner))) redirect("/confirm-age");
  return owner;
}

/** Projects already checked for an `Owner`. Each request makes its own, so nothing outlives a request. */
const checkedProjects = new WeakMap<Owner, Set<string>>();

/**
 * Must be awaited before any private project data is read or written. A missing project and
 * someone else's project give the same 404, so project IDs cannot be probed. Routes and the AI data
 * loader both call this; only the first call in a request reaches the database.
 */
export async function assertProjectOwner(owner: Owner, projectId: string): Promise<void> {
  if (checkedProjects.get(owner)?.has(projectId)) return;
  const { data, error } = await createServerSupabaseClient()
    .from("projects")
    .select("id")
    .eq("id", projectId)
    .eq("user_id", owner.userId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new ApiError("NOT_FOUND", "Project not found");
  checkedProjects.set(owner, (checkedProjects.get(owner) ?? new Set()).add(projectId));
}
