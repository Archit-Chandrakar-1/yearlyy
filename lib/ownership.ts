// Responsibility: the only place that decides who owns a project.
//
// Today an owner is whoever holds the project's anonymous token. When Supabase Auth is added,
// add a { kind: "user"; userId: string } variant to Owner, resolve it in requireOwner, and
// compare projects.user_id in assertProjectOwner. Route handlers do not need to change.
import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { ApiError } from "@/lib/api-response";
import { OWNER_TOKEN_HEADER } from "@/lib/constants";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export type Owner = { kind: "anonymous"; tokenHash: string };

// 32 random bytes encoded as base64url.
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/**
 * SHA-256 is sufficient here, unlike for passwords: the token has 256 bits of randomness,
 * so it cannot be guessed offline.
 */
function hashOwnerToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Return `token` to the browser once, at project creation. Store only `tokenHash`. */
export function createOwnerToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, tokenHash: hashOwnerToken(token) };
}

/** Identifies the caller, or throws 401. This does not prove access to any project. */
export function requireOwner(request: Request): Owner {
  const token = request.headers.get(OWNER_TOKEN_HEADER);
  if (!token || !TOKEN_PATTERN.test(token)) {
    throw new ApiError("UNAUTHORIZED", "A valid owner token is required");
  }
  return { kind: "anonymous", tokenHash: hashOwnerToken(token) };
}

/**
 * Must be awaited before any private project data is read or written. A missing project and a
 * wrong token give the same 404, so project IDs cannot be probed.
 */
export async function assertProjectOwner(owner: Owner, projectId: string): Promise<void> {
  const { data, error } = await createAdminSupabaseClient()
    .from("projects")
    .select("owner_token_hash")
    .eq("id", projectId)
    .maybeSingle();
  if (error) throw error;

  const stored = Buffer.from(data?.owner_token_hash ?? "", "hex");
  const provided = Buffer.from(owner.tokenHash, "hex");
  if (stored.length !== provided.length || !timingSafeEqual(stored, provided)) {
    throw new ApiError("NOT_FOUND", "Project not found");
  }
}
