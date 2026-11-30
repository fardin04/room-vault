import { sql } from "drizzle-orm";
import {
  bigserial,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  time,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

// Note: no `import "server-only"` here, because drizzle-kit and scripts/ load this file outside Next.

export const userRole = pgEnum("user_role", ["student", "club_rep", "teacher", "admin", "super_admin"]);
export const userStatus = pgEnum("user_status", ["active", "suspended"]);
export const roomType = pgEnum("room_type", ["classroom", "lab", "seminar_room"]);
export const bookingStatus = pgEnum("booking_status", [
  "pending",
  "approved",
  "rejected",
  "cancelled",
  "revoked",
  "expired",
  "completed",
]);
export const bookingPurpose = pgEnum("booking_purpose", [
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
]);
export const clubPosition = pgEnum("club_position", [
  "president",
  "vice_president",
  "general_secretary",
  "joint_secretary",
  "organizing_secretary",
  "treasurer",
  "executive_member",
]);

const tz = (name: string) => timestamp(name, { withTimezone: true });
const createdAt = () => tz("created_at").notNull().defaultNow();
const updatedAt = () =>
  tz("updated_at")
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

export const clubs = pgTable("clubs", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(),
  shortName: text("short_name").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: createdAt(),
});

// Better Auth core columns + RoomVault fields (Better Auth `additionalFields`). Session, account,
// verification and two_factor tables are added in Phase 2 from the Better Auth CLI output.
export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
  role: userRole("role").notNull().default("student"),
  status: userStatus("status").notNull().default("active"),
  department: text("department").notNull().default(""),
  designation: text("designation"),
  clubId: uuid("club_id").references(() => clubs.id),
  clubPosition: clubPosition("club_position"),
  isClubModerator: boolean("is_club_moderator").notNull().default(false),
  clubVerified: boolean("club_verified").notNull().default(false),
  uniIdEnc: text("uni_id_enc"),
  uniIdBidx: text("uni_id_bidx").unique(),
  phoneEnc: text("phone_enc"),
  mustChangePassword: boolean("must_change_password").notNull().default(false),
  twoFactorEnabled: boolean("two_factor_enabled").notNull().default(false),
  lastLoginAt: tz("last_login_at"),
});

export const rooms = pgTable(
  "rooms",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull().unique(),
    name: text("name").notNull(),
    type: roomType("type").notNull(),
    building: text("building").notNull(),
    floor: integer("floor"),
    capacity: integer("capacity").notNull(),
    features: text("features").array().notNull().default(sql`'{}'::text[]`),
    pcCount: integer("pc_count"),
    openTime: time("open_time").notNull().default("07:00"),
    closeTime: time("close_time").notNull().default("22:00"),
    isActive: boolean("is_active").notNull().default(true),
    isDemo: boolean("is_demo").notNull().default(false),
    description: text("description"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("rooms_capacity_positive", sql`${t.capacity} > 0`),
    check("rooms_hours_valid", sql`${t.closeTime} > ${t.openTime}`),
  ],
);

// The `during` tstzrange column, the EXCLUDE constraint and the duration CHECKs live in the raw
// migration drizzle/0001_booking_integrity.sql (Drizzle has no tstzrange type).
export const bookings = pgTable(
  "bookings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    code: text("code").notNull().unique(),
    roomId: uuid("room_id")
      .notNull()
      .references(() => rooms.id),
    userId: text("user_id")
      .notNull()
      .references(() => user.id),
    title: text("title").notNull(),
    purpose: bookingPurpose("purpose").notNull(),
    description: text("description"),
    attendees: integer("attendees").notNull(),
    startAt: tz("start_at").notNull(),
    endAt: tz("end_at").notNull(),
    status: bookingStatus("status").notNull().default("pending"),
    seriesId: uuid("series_id"),
    isDirect: boolean("is_direct").notNull().default(false),
    decidedBy: text("decided_by").references(() => user.id),
    decidedAt: tz("decided_at"),
    decisionNote: text("decision_note"),
    cancelReason: text("cancel_reason"),
    revokeReason: text("revoke_reason"),
    isEmergencyRevoke: boolean("is_emergency_revoke").notNull().default(false),
    version: integer("version").notNull().default(1),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("bookings_user_start_idx").on(t.userId, t.startAt.desc()),
    index("bookings_status_start_idx").on(t.status, t.startAt),
    index("bookings_room_start_idx").on(t.roomId, t.startAt),
    index("bookings_series_idx").on(t.seriesId),
    check("bookings_title_length", sql`char_length(${t.title}) between 3 and 120`),
    check("bookings_description_length", sql`${t.description} is null or char_length(${t.description}) <= 1000`),
  ],
);

export const bookingEvents = pgTable(
  "booking_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    bookingId: uuid("booking_id")
      .notNull()
      .references(() => bookings.id, { onDelete: "cascade" }),
    actorId: text("actor_id").references(() => user.id),
    fromStatus: bookingStatus("from_status"),
    toStatus: bookingStatus("to_status").notNull(),
    note: text("note"),
    meta: jsonb("meta").notNull().default({}),
    createdAt: createdAt(),
  },
  (t) => [index("booking_events_booking_idx").on(t.bookingId, t.createdAt)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    link: text("link"),
    readAt: tz("read_at"),
    createdAt: createdAt(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.readAt, t.createdAt.desc())],
);

export const calendarFeeds = pgTable("calendar_feeds", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id")
    .notNull()
    .unique()
    .references(() => user.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  createdAt: createdAt(),
  revokedAt: tz("revoked_at"),
});

// Append-only: UPDATE/DELETE/TRUNCATE are blocked by triggers in drizzle/0002_audit_append_only.sql.
export const auditLogs = pgTable(
  "audit_logs",
  {
    seq: bigserial("seq", { mode: "number" }).primaryKey(),
    createdAt: tz("created_at").notNull(),
    actorId: text("actor_id"),
    actorRole: userRole("actor_role"),
    action: text("action").notNull(),
    targetType: text("target_type"),
    targetId: text("target_id"),
    meta: jsonb("meta").notNull().default({}),
    ipHmac: text("ip_hmac"),
    userAgent: text("user_agent"),
    prevHash: text("prev_hash").notNull(),
    hash: text("hash").notNull(),
  },
  (t) => [index("audit_logs_actor_idx").on(t.actorId, t.seq), index("audit_logs_action_idx").on(t.action, t.seq)],
);

export const securityEvents = pgTable(
  "security_events",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    type: text("type").notNull(),
    ipHmac: text("ip_hmac"),
    emailHmac: text("email_hmac"),
    path: text("path"),
    meta: jsonb("meta").notNull().default({}),
    createdAt: createdAt(),
  },
  (t) => [index("security_events_type_idx").on(t.type, t.createdAt)],
);

export const systemSettings = pgTable("system_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedBy: text("updated_by"),
  updatedAt: updatedAt(),
});


// ---- Better Auth tables (shape from better-auth 1.7 getAuthTables with twoFactor + emailOTP) ----

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: tz("expires_at").notNull(),
    token: text("token").notNull().unique(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_idx").on(t.userId)],
);

// Holds the Argon2id password hash (providerId = "credential").
export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: tz("access_token_expires_at"),
    refreshTokenExpiresAt: tz("refresh_token_expires_at"),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("account_user_idx").on(t.userId)],
);

// Hashed email OTPs live here.
export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: tz("expires_at").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

// TOTP secret (encrypted by Better Auth with BETTER_AUTH_SECRET) + backup codes.
export const twoFactor = pgTable(
  "two_factor",
  {
    id: text("id").primaryKey(),
    secret: text("secret").notNull(),
    backupCodes: text("backup_codes").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    verified: boolean("verified").default(false),
    failedVerificationCount: integer("failed_verification_count").default(0),
    lockedUntil: tz("locked_until"),
  },
  (t) => [index("two_factor_user_idx").on(t.userId)],
);
