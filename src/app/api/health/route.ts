import { sql } from "drizzle-orm";
import { db } from "@/server/db/client";

export const dynamic = "force-dynamic";

// Public: reports DB reachability only, never versions or internals.
export async function GET() {
  let dbUp = false;
  try {
    await db.execute(sql`select 1`);
    dbUp = true;
  } catch {
    dbUp = false;
  }
  return Response.json({ ok: dbUp, db: dbUp ? "up" : "down", time: new Date().toISOString() }, { status: dbUp ? 200 : 503 });
}
