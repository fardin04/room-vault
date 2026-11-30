"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createBookingSchema, reasonSchema, rescheduleSchema, seriesSchema, slotSchema } from "@/lib/validation/booking";
import { getSession } from "@/server/auth/session";
import { ConflictError, PolicyError } from "@/server/errors";
import { enforceRateLimit } from "@/server/security/rate-limit";
import { requestMeta } from "@/server/security/request";
import * as bookings from "@/server/services/booking.service";
import * as series from "@/server/services/series.service";
import { parseForm, str, toFormState, withValues, type FormState } from "./form-state";

const KEEP = ["title", "purpose", "description"];

export type BookingFormState = FormState & {
  violations?: { code: string; message: string; earliestAllowedStart?: string }[];
  conflict?: unknown;
};

async function actor() {
  const u = await getSession();
  if (!u) redirect("/login");
  return u;
}

/** Live check for the booking form. Returns plain data; rule problems are results, not errors. */
export async function checkSlotAction(input: { roomId: string; start: string; end: string; attendees: number; excludeId?: string }) {
  const u = await getSession();
  if (!u) return null;
  const p = slotSchema.safeParse(input);
  if (!p.success) return null;
  const excludeId = z.uuid().optional().safeParse(input.excludeId).data;
  const { ip } = await requestMeta();
  try {
    await enforceRateLimit("availability", u.id, { ip, path: "check" });
    return await bookings.checkSlot(u, p.data, excludeId);
  } catch {
    return null;
  }
}

function bookingErrorState(e: unknown): BookingFormState {
  if (e instanceof PolicyError) return { violations: e.violations, error: e.violations[0]?.message };
  if (e instanceof ConflictError) return { conflict: e.details, error: e.message };
  return toFormState(e);
}

export async function createBookingAction(_: BookingFormState, fd: FormData): Promise<BookingFormState> {
  const u = await actor();
  const p = parseForm(createBookingSchema, {
    roomId: str(fd, "roomId"),
    start: str(fd, "start"),
    end: str(fd, "end"),
    attendees: str(fd, "attendees"),
    title: str(fd, "title"),
    purpose: str(fd, "purpose"),
    description: str(fd, "description"),
  });
  if (!p.ok) return withValues(p.state, fd, KEEP);
  const repeat = fd.get("repeat") === "on";
  const s = repeat ? seriesSchema.safeParse({ weeks: str(fd, "weeks"), skipDates: fd.getAll("skipDates").map(String) }) : null;
  if (s && !s.success) return withValues({ error: "Choose how many weeks to repeat." }, fd, KEEP);
  let target: string;
  try {
    if (s?.success) {
      const r = await series.createSeries(u, p.value, s.data.weeks, s.data.skipDates, await requestMeta());
      target = `/bookings/${r.first.id}?created=1&series=${r.count}`;
    } else {
      target = `/bookings/${(await bookings.createBooking(u, p.value, await requestMeta())).id}?created=1`;
    }
  } catch (e) {
    return withValues(bookingErrorState(e), fd, KEEP);
  }
  revalidatePath("/dashboard");
  redirect(target);
}

export async function cancelBookingAction(_: FormState, fd: FormData): Promise<FormState> {
  const u = await actor();
  const id = z.uuid().safeParse(str(fd, "bookingId"));
  const p = parseForm(reasonSchema, { reason: str(fd, "reason") });
  if (!id.success) return { error: "Booking not found." };
  if (!p.ok) return p.state;
  try {
    await bookings.cancelBooking(u, id.data, p.value.reason, await requestMeta());
  } catch (e) {
    return toFormState(e);
  }
  revalidatePath(`/bookings/${id.data}`);
  revalidatePath("/bookings");
  return { message: "Booking cancelled. The time is free for others again." };
}

export async function rescheduleBookingAction(_: BookingFormState, fd: FormData): Promise<BookingFormState> {
  const u = await actor();
  const id = z.uuid().safeParse(str(fd, "bookingId"));
  if (!id.success) return { error: "Booking not found." };
  const p = parseForm(rescheduleSchema, { start: str(fd, "start"), end: str(fd, "end"), roomId: str(fd, "roomId") || undefined });
  if (!p.ok) return p.state;
  try {
    await bookings.rescheduleByUser(u, id.data, p.value, await requestMeta());
  } catch (e) {
    return bookingErrorState(e);
  }
  revalidatePath(`/bookings/${id.data}`);
  redirect(`/bookings/${id.data}?moved=1`);
}

/** Per-week preview for the recurring option on the booking form. */
export async function previewSeriesAction(input: { roomId: string; start: string; end: string; attendees: number; weeks: number }) {
  const u = await getSession();
  if (!u) return null;
  const p = slotSchema.safeParse(input);
  const w = seriesSchema.shape.weeks.safeParse(input.weeks);
  if (!p.success || !w.success) return null;
  try {
    return await series.previewSeries(u, p.data, w.data);
  } catch (e) {
    return e instanceof PolicyError ? { weeks: [], violations: e.violations } : null;
  }
}
