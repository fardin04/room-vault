// Seed part 2 (LOGIC.md §15): 8 users with Argon2id passwords, encrypted PII and audit entries.
// Imported by scripts/seed.ts after .env.local is loaded. Run with `--conditions=react-server` (see package.json).
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";

type SeedUser = {
  email: string;
  name: string;
  role: "student" | "club_rep" | "teacher" | "admin" | "super_admin";
  department: string;
  uniId: string;
  designation?: string;
  club?: string;
  clubPosition?: "president" | "general_secretary";
  clubVerified?: boolean;
  isClubModerator?: boolean;
  mustChangePassword?: boolean;
  superAdmin?: boolean;
};

const USERS: SeedUser[] = [
  { email: "superadmin@pu.edu.bd", name: "System Owner", role: "super_admin", department: "IT", uniId: "PU-IT-0001", superAdmin: true },
  { email: "admin.rahim@pu.edu.bd", name: "Abdur Rahim", role: "admin", department: "Registrar Office", uniId: "PU-ADM-0102", mustChangePassword: true },
  { email: "admin.nusrat@pu.edu.bd", name: "Nusrat Jahan", role: "admin", department: "Registrar Office", uniId: "PU-ADM-0107", mustChangePassword: true },
  { email: "t.karim@pu.edu.bd", name: "Karim Hossain", role: "teacher", department: "CSE", uniId: "PU-FAC-2041", designation: "Assistant Professor", club: "PU Computer Club", isClubModerator: true },
  { email: "rep.cyber@student.presidency.edu.bd", name: "Farhan Ahmed", role: "club_rep", department: "CSE", uniId: "2231-CSE-0114", club: "PU Cyber Security Club", clubPosition: "president", clubVerified: true },
  { email: "rep.robotics@student.presidency.edu.bd", name: "Sadia Islam", role: "club_rep", department: "EEE", uniId: "2232-EEE-0087", club: "PU Robotics Club", clubPosition: "general_secretary" },
  { email: "student.ayesha@student.presidency.edu.bd", name: "Ayesha Rahman", role: "student", department: "CSE", uniId: "2241-CSE-0233" },
  { email: "student.tanvir@student.presidency.edu.bd", name: "Tanvir Hasan", role: "student", department: "BBA", uniId: "2242-BBA-0156" },
];

export async function seedUsers() {
  const superEmail = process.env.SEED_SUPER_ADMIN_EMAIL?.trim().toLowerCase();
  const superPassword = process.env.SEED_SUPER_ADMIN_PASSWORD;
  const demoPassword = process.env.SEED_DEMO_PASSWORD;
  if (!superPassword || !demoPassword || superPassword.length < 12 || demoPassword.length < 12) {
    console.log("Seed part 2 skipped: set SEED_SUPER_ADMIN_PASSWORD and SEED_DEMO_PASSWORD (12+ characters) in .env.local.");
    return;
  }

  const { db } = await import("../src/server/db/client");
  const { account, clubs, user } = await import("../src/server/db/schema");
  const { hashPassword } = await import("../src/server/auth/password");
  const { blindIndex, encryptField, piiAad } = await import("../src/server/crypto/field-encryption");
  const { audit } = await import("../src/server/audit/audit");

  const clubRows = await db.select({ id: clubs.id, name: clubs.name }).from(clubs);
  const clubId = (name?: string) => (name ? (clubRows.find((c) => c.name === name)?.id ?? null) : null);

  let created = 0;
  for (const s of USERS) {
    const email = s.superAdmin && superEmail ? superEmail : s.email;
    const [exists] = await db.select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1);
    if (exists) continue;
    const id = randomUUID();
    const passwordHash = await hashPassword(s.superAdmin ? superPassword : demoPassword);
    await db.transaction(async (tx) => {
      await tx.insert(user).values({
        id,
        name: s.name,
        email,
        emailVerified: true, // seed accounts skip the OTP step
        role: s.role,
        department: s.department,
        designation: s.designation ?? null,
        clubId: clubId(s.club),
        clubPosition: s.clubPosition ?? null,
        clubVerified: s.clubVerified ?? false,
        isClubModerator: s.isClubModerator ?? false,
        uniIdEnc: encryptField(s.uniId, piiAad("uni_id_enc", id)),
        uniIdBidx: blindIndex(s.uniId),
        mustChangePassword: s.mustChangePassword ?? false,
      });
      await tx.insert(account).values({ id: randomUUID(), accountId: id, providerId: "credential", userId: id, password: passwordHash });
      await audit(tx, null, "user.seed", { targetType: "user", targetId: id, data: { role: s.role } });
    });
    created++;
  }
  console.log(`Seed part 2: ${created} users created (existing skipped). Staff enrol 2FA on first sign-in at /s/<STAFF_GATE_KEY>.`);
}
