// Responsibility: browser-side API requests. The browser sends the session cookie by itself.
import type { ApiErrorBody } from "@/lib/types";

type ApiErrorDetails = ApiErrorBody["error"];

const UNREADABLE: ApiErrorDetails = {
  code: "INTERNAL_ERROR",
  message: "The server did not respond as expected. Check your connection and try again.",
};

const TIMED_OUT: ApiErrorDetails = {
  code: "SERVICE_UNAVAILABLE",
  message: "This is taking longer than it should. It may still finish, so reload the page before trying again.",
};

// AI requests may run for 60 seconds on the server, and a large file can be slow to send.
const READ_TIMEOUT_MS = 30_000;
const WRITE_TIMEOUT_MS = 75_000;
const UPLOAD_TIMEOUT_MS = 180_000;

const isTimeout = (error: unknown) => error instanceof DOMException && error.name === "TimeoutError";

export class ApiRequestError extends Error {
  constructor(readonly details: ApiErrorDetails) {
    super(details.message);
  }
}

export function toErrorDetails(error: unknown): ApiErrorDetails {
  if (error instanceof ApiRequestError) return error.details;
  return isTimeout(error) ? TIMED_OUT : UNREADABLE;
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

  const response = await fetch(path, {
    method,
    headers,
    body: isForm ? body : body && JSON.stringify(body),
    signal: AbortSignal.timeout(isForm ? UPLOAD_TIMEOUT_MS : method === "GET" ? READ_TIMEOUT_MS : WRITE_TIMEOUT_MS),
  });
  if (response.status === 401) window.location.replace("/login");
  // A platform error page, such as a timeout, is not JSON.
  const reply = await response.json().catch((error: unknown) => {
    if (isTimeout(error)) throw error;
    return null;
  });
  if (reply?.error?.code === "AGE_NOT_CONFIRMED") window.location.replace("/confirm-age");
  if (!response.ok || reply === null) throw new ApiRequestError(reply?.error ?? UNREADABLE);
  return reply as Result;
}
