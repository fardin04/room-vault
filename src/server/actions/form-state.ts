import "server-only";
import { notFound } from "next/navigation";
import type { z } from "zod";
import { fieldErrors, type FieldErrors } from "@/lib/validation/auth";
import { AppError, NotFoundError, RateLimitError, ValidationError } from "@/server/errors";

export type FormState = { error?: string; fields?: FieldErrors; message?: string; values?: Record<string, string> };

/** Echo back non-secret fields after an error, since React resets the form when an action finishes. Never passwords. */
export function withValues(state: FormState, fd: FormData, keys: string[]): FormState {
  const values: Record<string, string> = {};
  for (const k of keys) {
    const v = fd.get(k);
    if (typeof v === "string") values[k] = v.slice(0, 300);
  }
  return { ...state, values };
}

/** Maps service errors to inline form state. Unknown errors are logged and shown generically. */
export function toFormState(e: unknown): FormState {
  if (e instanceof NotFoundError) notFound();
  if (e instanceof RateLimitError) {
    const mins = Math.ceil(e.retryAfterSeconds / 60);
    return { error: `Too many attempts. Try again in ${mins} minute${mins === 1 ? "" : "s"}.` };
  }
  if (e instanceof ValidationError) {
    const raw = (e.details as { fields: Record<string, string[] | undefined> }).fields;
    const fields: FieldErrors = {};
    for (const [k, v] of Object.entries(raw)) if (v?.[0]) fields[k] = v[0];
    return { error: fields.form, fields };
  }
  if (e instanceof AppError) return { error: e.message };
  console.error("[action]", e);
  return { error: "Something went wrong. Try again." };
}

export function parseForm<T extends z.ZodType>(schema: T, data: unknown): { ok: true; value: z.infer<T> } | { ok: false; state: FormState } {
  const r = schema.safeParse(data);
  return r.success ? { ok: true, value: r.data } : { ok: false, state: { fields: fieldErrors(r.error) } };
}

export const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === "string" ? v : undefined;
};
