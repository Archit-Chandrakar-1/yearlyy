"use client";
// Responsibility: loads a project, and is the only place that stores its owner token.
// Replace the token helpers with the Supabase session once authentication is added.
import type { AsyncState, Project } from "@/lib/types";

const tokenKey = (projectId: string) => `yearlyy:owner-token:${projectId}`;

export function saveOwnerToken(projectId: string, token: string): void {
  localStorage.setItem(tokenKey(projectId), token);
}

/** Send the result in the OWNER_TOKEN_HEADER header. Never put it in a URL. */
export function getOwnerToken(projectId: string): string | null {
  return localStorage.getItem(tokenKey(projectId));
}

// Placeholder: will call GET /api/projects/[projectId].
export function useProject(_projectId: string): AsyncState<Project> {
  return { status: "idle" };
}
