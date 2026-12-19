// Responsibility: structured API errors and request parsing shared by every route handler.
import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
import { logTiming } from "@/lib/timing";
import type { ApiErrorBody, ApiErrorCode } from "@/lib/types";

const STATUS_BY_CODE: Record<ApiErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHORIZED: 401,
  NOT_FOUND: 404,
  FILE_TOO_LARGE: 413,
  UNSUPPORTED_FILE_TYPE: 415,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
  NOT_IMPLEMENTED: 501,
  AI_ERROR: 502,
};

export class ApiError extends Error {
  constructor(
    readonly code: ApiErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * Placeholder used until a feature is built. Pass the status the finished route will return
 * on success, so the planned contract is visible in the response.
 */
export function notImplemented(feature: string, successStatus?: number): ApiError {
  return new ApiError(
    "NOT_IMPLEMENTED",
    `${feature} is not implemented yet`,
    successStatus ? { successStatus } : undefined,
  );
}

/**
 * Logs an unexpected error without its message: database and parser messages can quote the
 * user's own data. The name, code and stack frames are enough to locate the fault.
 */
function logUnexpectedError(error: unknown): void {
  const { name, code, stack } = (error ?? {}) as { name?: string; code?: string; stack?: string };
  const frames = stack?.split("\n").filter((line) => /^\s+at /.test(line)).slice(0, 8);
  console.error(JSON.stringify({ type: "error", name, code, frames }));
}

/** Route name for logs, with IDs and any other caller-supplied segment masked. */
function getOperationName(request: NextRequest): string {
  const known = /^(|api|projects|uploads|preview|analysis|chat|action-plan|share)$/;
  const path = request.nextUrl.pathname
    .split("/")
    .map((segment) => (known.test(segment) ? segment : ":id"))
    .join("/");
  return `${request.method} ${path}`;
}

function toErrorResponse(error: unknown): Response {
  if (!(error instanceof ApiError)) logUnexpectedError(error);
  const apiError =
    error instanceof ApiError ? error : new ApiError("INTERNAL_ERROR", "Something went wrong");
  const body: ApiErrorBody = {
    error: { code: apiError.code, message: apiError.message, details: apiError.details },
  };
  return NextResponse.json(body, { status: STATUS_BY_CODE[apiError.code] });
}

/** Wraps a route handler: times it, and turns anything it throws into a structured error. */
export function withApiErrors<Context>(
  handler: (request: NextRequest, context: Context) => Promise<Response>,
) {
  return async (request: NextRequest, context: Context): Promise<Response> => {
    const start = performance.now();
    let response: Response;
    try {
      response = await handler(request, context);
    } catch (error) {
      response = toErrorResponse(error);
    }
    logTiming({
      operation: getOperationName(request),
      durationMs: Math.round((performance.now() - start) * 10) / 10,
      ok: response.ok,
    });
    return response;
  };
}

export function parseInput<Schema extends z.ZodType>(schema: Schema, input: unknown): z.infer<Schema> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new ApiError(
      "VALIDATION_ERROR",
      "Invalid request",
      result.error.issues.map(({ path, message }) => ({ path: path.join("."), message })),
    );
  }
  return result.data;
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new ApiError("VALIDATION_ERROR", "Request body must be valid JSON");
  }
}

export async function readFormData(request: Request): Promise<Record<string, FormDataEntryValue>> {
  try {
    return Object.fromEntries(await request.formData());
  } catch {
    throw new ApiError("VALIDATION_ERROR", "Request body must be multipart form data");
  }
}
