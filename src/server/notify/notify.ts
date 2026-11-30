import "server-only";
import { appUrl } from "@/env";
import { notificationRepo } from "@/server/db/repos/notification.repo";
import { sendEmail, type EmailPriority } from "./email";
import { realtime } from "./realtime";
import {
  bookingApprovedEmail,
  bookingRejectedEmail,
  bookingRescheduledEmail,
  bookingRevokedEmail,
  clubVerifiedEmail,
  newRequestAdminEmail,
  type BookingEmailInfo,
  type Email,
} from "@/emails/templates";
import { formatDate, formatRange } from "@/lib/format";

// In-app row always; email through the budget guard (LOGIC.md §11). Runs after the DB commit and never throws:
// a failed email must not undo or hide a decision that is already saved.

type BookingRef = { id: string; code: string; startAt: Date; endAt: Date; roomCode: string; userId: string; userEmail: string };

const info = (b: BookingRef, linkPath = `/bookings/${b.id}`): BookingEmailInfo => ({
  code: b.code,
  room: b.roomCode,
  when: `${formatDate(b.startAt)}, ${formatRange(b.startAt, b.endAt, false)}`,
  link: `${appUrl}${linkPath}`,
});

async function deliver(rows: { userId: string; email?: string; type: string; title: string; body: string; link: string }[], mail?: { build: (to: string) => Email; priority: EmailPriority }) {
  try {
    await notificationRepo.insertMany(rows.map(({ userId, type, title, body, link }) => ({ userId, type, title, body, link })));
  } catch (e) {
    console.error("[notify] in-app insert failed", e instanceof Error ? e.message : "");
  }
  await realtime.notification(rows.map((r) => r.userId));
  if (!mail) return;
  await Promise.all(
    rows.filter((r) => r.email).map((r) => sendEmail(r.email!, mail.build(r.email!), mail.priority).catch((e) => console.error("[notify] email failed", e instanceof Error ? e.message : ""))),
  );
}

export const notify = {
  approved: (b: BookingRef, note?: string | null) =>
    deliver([{ userId: b.userId, email: b.userEmail, type: "booking.approved", title: `${b.code} approved`, body: `${b.roomCode}, ${info(b).when}`, link: `/bookings/${b.id}` }], {
      build: () => bookingApprovedEmail(info(b), note),
      priority: "P1",
    }),

  rejected: (b: BookingRef, reason: string, alternatives: string[]) =>
    deliver([{ userId: b.userId, email: b.userEmail, type: "booking.rejected", title: `${b.code} not approved`, body: reason, link: `/bookings/${b.id}` }], {
      build: () => bookingRejectedEmail(info(b), reason, alternatives),
      priority: "P1",
    }),

  revoked: (b: BookingRef, reason: string, urgent: boolean) =>
    deliver([{ userId: b.userId, email: b.userEmail, type: "booking.revoked", title: `${urgent ? "Urgent: " : ""}${b.code} revoked`, body: reason, link: `/bookings/${b.id}` }], {
      build: () => bookingRevokedEmail(info(b), reason, urgent),
      priority: urgent ? "P0" : "P1",
    }),

  rescheduled: (b: BookingRef, reason: string) =>
    deliver([{ userId: b.userId, email: b.userEmail, type: "booking.rescheduled", title: `${b.code} moved`, body: `${b.roomCode}, ${info(b).when}`, link: `/bookings/${b.id}` }], {
      build: () => bookingRescheduledEmail(info(b), reason),
      priority: "P1",
    }),

  clubVerified: (userId: string, email: string, club: string) =>
    deliver([{ userId, email, type: "club.verified", title: "Club role verified", body: club, link: "/dashboard" }], {
      build: () => clubVerifiedEmail(club, `${appUrl}/dashboard`),
      priority: "P1",
    }),

  /** In-app for every admin; instant email only for short-notice requests (≤ 1 h), the rest go into the digest. */
  async newRequest(b: BookingRef) {
    const staff = await notificationRepo.staffRecipients().catch(() => []);
    const short = +b.endAt - +b.startAt <= 60 * 60000;
    await deliver(
      staff.map((s) => ({ userId: s.id, email: short ? s.email : undefined, type: "request.new", title: `New request ${b.code}`, body: `${b.roomCode}, ${info(b).when}`, link: `/admin/requests/${b.id}` })),
      short ? { build: () => newRequestAdminEmail(info(b, `/admin/requests/${b.id}`)), priority: "P1" } : undefined,
    );
  },

  /** The requester's own confirmation (in-app only). */
  requestReceived: (b: BookingRef) =>
    deliver([{ userId: b.userId, type: "booking.received", title: `Request ${b.code} received`, body: `${b.roomCode}, ${info(b).when}. Staff will review it.`, link: `/bookings/${b.id}` }]),
};

export type { BookingRef };
