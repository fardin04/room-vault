import "server-only";
import type { SessionUser } from "@/server/auth/session";
import { assertCan } from "@/server/auth/authorize";
import { bookingRepo } from "@/server/db/repos/booking.repo";
import { NotFoundError } from "@/server/errors";
import { minuteOfDay } from "@/lib/format";
import { getDetail } from "./booking.service";
import { getRoomDay } from "./room.service";
import { getPolicy } from "./settings.service";

/** Everything the booking form needs: room, the day's blocks, the policy and the user's quota usage. */
export async function getBookingFormData(actor: SessionUser, roomId: string, dateKey: string) {
  assertCan(actor, "booking.create");
  const [day, policy, activeCount] = await Promise.all([getRoomDay(roomId, dateKey), getPolicy(), bookingRepo.countActive(actor.id, new Date())]);
  return { room: day.room, blocks: day.blocks, policy, activeCount };
}

/** Reschedule page data. The booking's own block is removed from the timeline and shown as a ghost instead. */
export async function getRescheduleData(actor: SessionUser, bookingId: string, dateKey?: string) {
  const detail = await getDetail(actor, bookingId);
  if (!detail.canReschedule) throw new NotFoundError();
  const b = detail.booking;
  const key = dateKey ?? new Date(b.startAt.getTime() + 6 * 3600000).toISOString().slice(0, 10);
  const [day, policy, activeCount] = await Promise.all([getRoomDay(b.roomId, key), getPolicy(), bookingRepo.countActive(actor.id, new Date(), b.id)]);
  const sameDay = new Date(b.startAt.getTime() + 6 * 3600000).toISOString().slice(0, 10) === key;
  return {
    booking: { id: b.id, code: b.code, attendees: b.attendees, title: b.title, startAt: b.startAt.toISOString(), endAt: b.endAt.toISOString(), status: b.status },
    room: day.room,
    dateKey: key,
    blocks: day.blocks.filter((x) => !(x.start === b.startAt.toISOString() && x.end === b.endAt.toISOString())),
    ghost: sameDay ? { start: minuteOfDay(b.startAt), end: minuteOfDay(b.endAt) } : undefined,
    policy,
    activeCount,
  };
}
