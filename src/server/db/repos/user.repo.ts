import "server-only";
import { and, desc, eq, ne } from "drizzle-orm";
import { db } from "@/server/db/client";
import { clubs, session, user } from "@/server/db/schema";

export const userRepo = {
  async findByEmail(email: string) {
    const [u] = await db.select().from(user).where(eq(user.email, email.trim().toLowerCase())).limit(1);
    return u ?? null;
  },
  async findById(id: string) {
    const [u] = await db.select().from(user).where(eq(user.id, id)).limit(1);
    return u ?? null;
  },
  async uniIdTaken(bidx: string) {
    const [u] = await db.select({ id: user.id }).from(user).where(eq(user.uniIdBidx, bidx)).limit(1);
    return Boolean(u);
  },
  async update(id: string, data: Partial<typeof user.$inferInsert>) {
    await db.update(user).set(data).where(eq(user.id, id));
  },
  async delete(id: string) {
    await db.delete(user).where(eq(user.id, id));
  },
  async activeClub(id: string) {
    const [c] = await db.select().from(clubs).where(and(eq(clubs.id, id), eq(clubs.isActive, true))).limit(1);
    return c ?? null;
  },
  async listActiveClubs() {
    return db.select({ id: clubs.id, name: clubs.name }).from(clubs).where(eq(clubs.isActive, true)).orderBy(clubs.name);
  },
  /** The user's sessions without their tokens (tokens never leave the server). */
  async listSessions(userId: string) {
    return db
      .select({ id: session.id, createdAt: session.createdAt, updatedAt: session.updatedAt, userAgent: session.userAgent, expiresAt: session.expiresAt })
      .from(session)
      .where(eq(session.userId, userId))
      .orderBy(desc(session.updatedAt));
  },
  /** Scoped delete: a user can only end their own sessions. */
  async deleteSession(userId: string, sessionId: string) {
    await db.delete(session).where(and(eq(session.id, sessionId), eq(session.userId, userId)));
  },
  async deleteOtherSessions(userId: string, keepSessionId: string) {
    await db.delete(session).where(and(eq(session.userId, userId), ne(session.id, keepSessionId)));
  },
};
