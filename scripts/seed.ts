// Seed data (LOGIC.md §15). Run: pnpm db:seed
// Part 1: rooms + clubs. Part 2: users (seed-users.ts). Part 3: 24 bookings + history + audit (seed-bookings.ts).
// Run with `--conditions=react-server` (pnpm db:seed does) so server modules can be reused.
// Idempotent: existing rows (matched by unique code/name) are left alone.
import { config } from "dotenv";
import { Pool, neonConfig } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";
import ws from "ws";
import * as schema from "../src/server/db/schema";
import { seedUsers } from "./seed-users";
import { seedBookings } from "./seed-bookings";

config({ path: [".env.local", ".env"], quiet: true });
neonConfig.webSocketConstructor = ws;

const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
if (!url) throw new Error("Set DATABASE_URL_UNPOOLED (or DATABASE_URL) in .env.local");

const pool = new Pool({ connectionString: url });
const db = drizzle({ client: pool, schema });

type NewRoom = typeof schema.rooms.$inferInsert;

const ROOMS: NewRoom[] = [
  { code: "CR-301", name: "Classroom 301", type: "classroom", building: "Main", floor: 3, capacity: 40, features: ["projector", "whiteboard", "ac"] },
  { code: "CR-302", name: "Classroom 302", type: "classroom", building: "Main", floor: 3, capacity: 40, features: ["projector", "whiteboard"] },
  { code: "CR-401", name: "Classroom 401", type: "classroom", building: "Main", floor: 4, capacity: 60, features: ["projector", "smart_board", "ac"] },
  { code: "CR-402", name: "Classroom 402", type: "classroom", building: "Main", floor: 4, capacity: 60, features: ["projector", "whiteboard", "ac"] },
  { code: "CR-501", name: "Classroom 501", type: "classroom", building: "Main", floor: 5, capacity: 80, features: ["projector", "sound_system", "ac"] },
  { code: "LAB-1", name: "Computer Lab 1", type: "lab", building: "Main", floor: 6, capacity: 40, pcCount: 40, features: ["pcs", "projector", "ac"] },
  { code: "LAB-2", name: "Computer Lab 2", type: "lab", building: "Main", floor: 6, capacity: 40, pcCount: 40, features: ["pcs", "projector", "ac"] },
  { code: "LAB-NET", name: "Networking Lab", type: "lab", building: "Main", floor: 7, capacity: 30, pcCount: 30, features: ["pcs", "network_rack"] },
  { code: "LAB-EEE", name: "Electronics Lab", type: "lab", building: "Main", floor: 7, capacity: 30, features: ["workbenches", "oscilloscopes"] },
  { code: "SR-A", name: "Seminar Room A", type: "seminar_room", building: "Main", floor: 2, capacity: 120, features: ["projector", "sound_system", "ac"] },
  { code: "SR-B", name: "Seminar Room B", type: "seminar_room", building: "Main", floor: 2, capacity: 80, features: ["projector", "sound_system"] },
  { code: "AUD-1", name: "Mini Auditorium", type: "seminar_room", building: "Main", floor: 1, capacity: 200, features: ["stage", "sound_system", "projector"] },
  // Hidden from search; used only by the Race Lab concurrency proof.
  { code: "RACE-DEMO", name: "Race Lab Demo Room", type: "classroom", building: "Main", floor: null, capacity: 50, features: [], isDemo: true },
];

const CLUBS: (typeof schema.clubs.$inferInsert)[] = [
  { name: "PU Cyber Security Club", shortName: "Cyber" },
  { name: "PU Computer Club", shortName: "Computer" },
  { name: "PU Robotics Club", shortName: "Robotics" },
  { name: "PU Debating Club", shortName: "Debating" },
  { name: "PU Cultural Club", shortName: "Cultural" },
  { name: "PU Photography Club", shortName: "Photography" },
];

async function main() {
  const rooms = await db.insert(schema.rooms).values(ROOMS).onConflictDoNothing({ target: schema.rooms.code }).returning();
  const clubs = await db.insert(schema.clubs).values(CLUBS).onConflictDoNothing({ target: schema.clubs.name }).returning();
  console.log(`Seed part 1: ${rooms.length} rooms and ${clubs.length} clubs inserted (existing rows skipped).`);
  await seedUsers();
  await seedBookings();
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
    process.exit(process.exitCode ?? 0); // the app's own DB pool (used by part 2) stays open otherwise
  });
