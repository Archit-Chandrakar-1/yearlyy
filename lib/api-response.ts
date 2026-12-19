// Responsibility: structured API errors and request parsing shared by every route handler.
import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import type { z } from "zod";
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

/** Wraps a route handler so anything it throws becomes a structured error response. */
export function withApiErrors<Context>(
  handler: (request: NextRequest, context: Context) => Promise<Response>,
) {
  return async (request: NextRequest, context: Context): Promise<Response> => {
    try {
      return await handler(request, context);
    } catch (error) {
      if (!(error instanceof ApiError)) console.error(error);
      const apiError =
        error instanceof ApiError
          ? error
          : new ApiError("INTERNAL_ERROR", "Something went wrong");
      const body: ApiErrorBody = {
        error: { code: apiError.code, message: apiError.message, details: apiError.details },
      };
      return NextResponse.json(body, { status: STATUS_BY_CODE[apiError.code] });
    }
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
