// Responsibility: the only place that decides who owns a project.
//
// Today an owner is whoever holds the project's anonymous token. When Supabase Auth is added,
// add a { kind: "user"; userId: string } variant to Owner, resolve it in requireOwner, and
// compare projects.user_id in assertProjectOwner. Route handlers do not need to change.
import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { ApiError, notImplemented } from "@/lib/api-response";
import { OWNER_TOKEN_HEADER } from "@/lib/constants";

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
 * Must be awaited before any private project data is read or written. It throws until it is
 * implemented, so access fails closed.
 *
 * Next: load projects.owner_token_hash by ID and compare it using timingSafeEqual. Throw the
 * same NOT_FOUND for a missing project and a wrong token, so project IDs cannot be probed.
 */
export async function assertProjectOwner(_owner: Owner, _projectId: string): Promise<void> {
  throw notImplemented("Project ownership check");
}
