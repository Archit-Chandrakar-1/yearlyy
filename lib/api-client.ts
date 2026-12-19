// Responsibility: browser-side API requests, and the only place that stores owner tokens.
// Replace the token helpers with the Supabase session once authentication is added.
import { OWNER_TOKEN_HEADER } from "@/lib/constants";
import type { ApiErrorBody } from "@/lib/types";

type ApiErrorDetails = ApiErrorBody["error"];

const tokenKey = (projectId: string) => `yearlyy:owner-token:${projectId}`;

export function saveOwnerToken(projectId: string, token: string): void {
  localStorage.setItem(tokenKey(projectId), token);
}

const UNREADABLE: ApiErrorDetails = {
  code: "INTERNAL_ERROR",
  message: "The server did not respond as expected. Check your connection and try again.",
};

export class ApiRequestError extends Error {
  constructor(readonly details: ApiErrorDetails) {
    super(details.message);
  }
}

export function toErrorDetails(error: unknown): ApiErrorDetails {
  return error instanceof ApiRequestError ? error.details : UNREADABLE;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  /** Sends this project's owner token. Leave out only when creating a project. */
  projectId?: string;
  /** FormData is sent as it is; anything else as JSON. */
  body?: FormData | object;
}

/** Returns the parsed reply, or throws ApiRequestError. */
export async function apiRequest<Result>(path: string, options: RequestOptions = {}): Promise<Result> {
  const { method = "GET", projectId, body } = options;
  const headers = new Headers();
  const token = projectId && localStorage.getItem(tokenKey(projectId));
  if (token) headers.set(OWNER_TOKEN_HEADER, token);
  const isForm = body instanceof FormData;
  if (body && !isForm) headers.set("content-type", "application/json");

  const response = await fetch(path, { method, headers, body: isForm ? body : body && JSON.stringify(body) });
  // A platform error page, such as a timeout, is not JSON.
  const reply = await response.json().catch(() => null);
  if (!response.ok || reply === null) throw new ApiRequestError(reply?.error ?? UNREADABLE);
  return reply as Result;
}
