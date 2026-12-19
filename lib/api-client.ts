// Responsibility: browser-side API requests. The browser sends the session cookie by itself.
import type { ApiErrorBody } from "@/lib/types";

type ApiErrorDetails = ApiErrorBody["error"];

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
  /** FormData is sent as it is; anything else as JSON. */
  body?: FormData | object;
}

/** Returns the parsed reply, or throws ApiRequestError. Opens the login or age page if that is needed first. */
export async function apiRequest<Result>(path: string, options: RequestOptions = {}): Promise<Result> {
  const { method = "GET", body } = options;
  const headers = new Headers();
  const isForm = body instanceof FormData;
  if (body && !isForm) headers.set("content-type", "application/json");

  const response = await fetch(path, { method, headers, body: isForm ? body : body && JSON.stringify(body) });
  if (response.status === 401) window.location.replace("/login");
  // A platform error page, such as a timeout, is not JSON.
  const reply = await response.json().catch(() => null);
  if (reply?.error?.code === "AGE_NOT_CONFIRMED") window.location.replace("/confirm-age");
  if (!response.ok || reply === null) throw new ApiRequestError(reply?.error ?? UNREADABLE);
  return reply as Result;
}
