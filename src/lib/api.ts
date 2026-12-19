import { NextResponse } from "next/server";

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

/**
 * Convert thrown errors into JSON responses without leaking stack traces.
 * Auth failures become 401/403 instead of generic 500s.
 */
export function errorResponse(error: unknown) {
  if (isApiError(error)) {
    return NextResponse.json({ error: error.message }, { status: error.status });
  }

  const message = error instanceof Error ? error.message : "Unexpected server error";
  const status = message === "Unauthenticated" ? 401 : message.startsWith("Forbidden") ? 403 : 500;
  return NextResponse.json({ error: message }, { status });
}
