import { z } from "zod";

export const ROOM_TYPES = ["classroom", "lab", "seminar_room"] as const;
export const ROOM_FEATURES = ["projector", "whiteboard", "smart_board", "ac", "pcs", "sound_system", "network_rack", "stage"] as const;
export const PURPOSES = [
  "class",
  "makeup_class",
  "lab_session",
  "club_event",
  "workshop",
  "seminar",
  "meeting",
  "study_group",
  "exam",
  "other",
] as const;
export type Purpose = (typeof PURPOSES)[number];

/** Generic label shown to everyone; never the requester's name (SECURITY.md S18). */
export const PURPOSE_LABEL: Record<Purpose, string> = {
  class: "Class",
  makeup_class: "Make-up class",
  lab_session: "Lab session",
  club_event: "Club event",
  workshop: "Workshop",
  seminar: "Seminar",
  meeting: "Meeting",
  study_group: "Study group",
  exam: "Exam or quiz",
  other: "Booked",
};

export const FEATURE_LABEL: Record<(typeof ROOM_FEATURES)[number], string> = {
  projector: "Projector",
  whiteboard: "Whiteboard",
  smart_board: "Smart board",
  ac: "Air conditioning",
  pcs: "PCs",
  sound_system: "Sound system",
  network_rack: "Network rack",
  stage: "Stage",
};

const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD");
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM");
const iso = z.iso.datetime({ offset: true }).transform((s) => new Date(s));
const optionalString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || undefined);

/** /rooms search params. Unknown values are dropped rather than erroring, so shared links never break. */
export const roomSearchSchema = z.object({
  type: z.enum(ROOM_TYPES).optional().catch(undefined),
  date: dateKey.optional().catch(undefined),
  from: hhmm.optional().catch(undefined),
  to: hhmm.optional().catch(undefined),
  capacity: z.coerce.number().int().min(1).max(1000).optional().catch(undefined),
  building: optionalString(40).catch(undefined),
  features: z
    .string()
    .optional()
    .transform((v) => (v ? v.split(",").filter((f): f is (typeof ROOM_FEATURES)[number] => (ROOM_FEATURES as readonly string[]).includes(f)) : []))
    .catch([]),
  view: z.enum(["list", "grid"]).optional().catch(undefined),
});
export type RoomSearch = z.infer<typeof roomSearchSchema>;

export const slotSchema = z
  .object({ roomId: z.uuid(), start: iso, end: iso, attendees: z.coerce.number().int().min(1, "At least 1 person").max(1000) })
  .refine((v) => v.end > v.start, { path: ["end"], message: "End must be after start" });

export const createBookingSchema = z
  .object({
    roomId: z.uuid(),
    start: iso,
    end: iso,
    attendees: z.coerce.number().int().min(1, "At least 1 person").max(1000),
    title: z.string().trim().min(3, "At least 3 characters").max(120),
    purpose: z.enum(PURPOSES, { message: "Choose a purpose" }),
    description: optionalString(1000),
  })
  .refine((v) => v.end > v.start, { path: ["end"], message: "End must be after start" });
export type CreateBookingInput = z.infer<typeof createBookingSchema>;

export const seriesSchema = z.object({
  weeks: z.coerce.number().int().min(2, "At least 2 weeks").max(12, "At most 12 weeks"),
  skipDates: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(12).default([]),
});

export const reasonSchema = z.object({ reason: z.string().trim().min(10, "Write at least 10 characters").max(500) });

export const rescheduleSchema = z
  .object({ start: iso, end: iso, roomId: z.uuid().optional() })
  .refine((v) => v.end > v.start, { path: ["end"], message: "End must be after start" });

export const BOOKING_TABS = ["upcoming", "pending", "past", "closed"] as const;
export type BookingTab = (typeof BOOKING_TABS)[number];
export const myBookingsSchema = z.object({
  status: z.enum(BOOKING_TABS).catch("upcoming"),
  page: z.coerce.number().int().min(1).max(1000).catch(1),
});

export const isoDateKey = dateKey;
export const timeOfDay = hhmm;
