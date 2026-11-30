import "server-only";
import Pusher from "pusher";
import { env } from "@/env";
import { dhakaDateKey } from "@/lib/time";

// Pusher Channels (ARCHITECTURE.md realtime table). Fired after the DB commit; never throws.
// Without Pusher keys the app still works: clients fall back to polling every 15 s.
const pusher =
  env.PUSHER_APP_ID && env.PUSHER_KEY && env.PUSHER_SECRET
    ? new Pusher({ appId: env.PUSHER_APP_ID, key: env.PUSHER_KEY, secret: env.PUSHER_SECRET, cluster: env.PUSHER_CLUSTER, useTLS: true })
    : null;

async function send(channels: string[], event: string, data: Record<string, unknown>) {
  if (!pusher || !channels.length) return;
  try {
    await pusher.trigger(channels, event, data);
  } catch (e) {
    console.error("[realtime] trigger failed", e instanceof Error ? e.message : "");
  }
}

export const realtime = {
  /** A booking changed: the room's public timeline (no personal data), the requester, and the staff queue. */
  booking(b: { id: string; roomId: string; userId: string; startAt: Date; status: string }, staffEvent: "request.new" | "request.decided" = "request.decided") {
    return Promise.all([
      send([`room-${b.roomId}`], "availability.changed", { roomId: b.roomId, date: dhakaDateKey(b.startAt) }),
      send([`private-user-${b.userId}`], "booking.updated", { bookingId: b.id, status: b.status }),
      send(["private-staff"], staffEvent, { bookingId: b.id }),
    ]);
  },
  notification: (userIds: string[]) => send(userIds.map((id) => `private-user-${id}`), "notification.new", {}),
  security: (type: string) => send(["private-staff-security"], "security.event", { type }),
};

/** Channel authorisation for /api/realtime/auth. Returns null when the user may not join. */
export function authorizeChannel(user: { id: string; role: string }, socketId: string, channel: string) {
  if (!pusher) return null;
  const staff = user.role === "admin" || user.role === "super_admin";
  const allowed =
    channel === `private-user-${user.id}` || (channel === "private-staff" && staff) || (channel === "private-staff-security" && user.role === "super_admin");
  return allowed ? pusher.authorizeChannel(socketId, channel) : null;
}
