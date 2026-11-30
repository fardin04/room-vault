import "server-only";
import { randomUUID } from "node:crypto";

export type ErrorCode =
  | "VALIDATION_FAILED"
  | "UNAUTHENTICATED"
  | "NOT_FOUND"
  | "BOOKING_CONFLICT"
  | "ALREADY_DECIDED"
  | "POLICY_VIOLATION"
  | "RATE_LIMITED"
  | "INTERNAL";

export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

export class ValidationError extends AppError {
  constructor(fields: Record<string, string[] | undefined>, message = "Some fields are not valid.") {
    super(400, "VALIDATION_FAILED", message, { fields });
  }
}

export class UnauthenticatedError extends AppError {
  constructor() {
    super(401, "UNAUTHENTICATED", "Please sign in.");
  }
}

/** Used for missing resources AND for resources the caller may not know exist. */
export class NotFoundError extends AppError {
  constructor() {
    super(404, "NOT_FOUND", "Not found.");
  }
}

export type ViolationCode =
  | "VALIDATION"
  | "LEAD_TIME"
  | "MAX_DURATION"
  | "MIN_DURATION"
  | "OUTSIDE_HOURS"
  | "HORIZON"
  | "CAPACITY"
  | "ROOM_TYPE_NOT_ALLOWED"
  | "QUOTA_EXCEEDED"
  | "RESCHEDULE_CUTOFF"
  | "REVOKE_CUTOFF"
  | "IN_PAST"
  | "ACCOUNT_SUSPENDED";

export type Violation = { code: ViolationCode; message: string; earliestAllowedStart?: string };

export class PolicyError extends AppError {
  constructor(readonly violations: Violation[]) {
    super(422, "POLICY_VIOLATION", violations[0]?.message ?? "This booking breaks a booking rule.", { violations });
  }
}

export type ConflictDetail = { start: string; end: string; status: string; label: string; overlapMinutes: number };

export class ConflictError extends AppError {
  constructor(
    message: string,
    details: { requested: { start: string; end: string }; conflicts: ConflictDetail[]; raceDetected: boolean; alternatives: unknown },
  ) {
    super(409, "BOOKING_CONFLICT", message, details);
  }
}

export class AlreadyDecidedError extends AppError {
  constructor(message: string) {
    super(409, "ALREADY_DECIDED", message);
  }
}

export class RateLimitError extends AppError {
  constructor(readonly retryAfterSeconds: number) {
    super(429, "RATE_LIMITED", "Too many requests. Please wait and try again.");
  }
}

/** The single mapper from any thrown value to an HTTP JSON response. Never leaks internals. */
export function toErrorResponse(err: unknown): Response {
  if (err instanceof AppError) {
    const headers: HeadersInit = err instanceof RateLimitError ? { "Retry-After": String(err.retryAfterSeconds) } : {};
    return Response.json(
      { error: { code: err.code, message: err.message, ...(err.details ? { details: err.details } : {}) } },
      { status: err.status, headers },
    );
  }
  const id = randomUUID();
  console.error(`[error ${id}]`, err);
  return Response.json(
    { error: { code: "INTERNAL", message: "Something went wrong.", details: { errorId: id } } },
    { status: 500 },
  );
}
