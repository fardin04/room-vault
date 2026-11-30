// Create or rotate a super admin. Run:
//   SEED_SUPER_ADMIN_PASSWORD='...' pnpm admin:create someone@pu.edu.bd "Full Name"
// Sets the password, role super_admin, and resets 2FA so the owner enrols again on next sign-in.
import { randomUUID } from "node:crypto";
import { config } from "dotenv";

config({ path: [".env.local", ".env"], quiet: true });

async function main() {
  const [emailArg, ...nameParts] = process.argv.slice(2);
  const email = emailArg?.trim().toLowerCase();
  const password = process.env.SEED_SUPER_ADMIN_PASSWORD;
  if (!email?.endsWith("@pu.edu.bd")) throw new Error("Usage: pnpm admin:create <name>@pu.edu.bd \"Full Name\"");
  if (!password || password.length < 12) throw new Error("Set SEED_SUPER_ADMIN_PASSWORD (12+ characters)");

  const { eq } = await import("drizzle-orm");
  const { db } = await import("../src/server/db/client");
  const { account, twoFactor, user } = await import("../src/server/db/schema");
  const { hashPassword } = await import("../src/server/auth/password");
  const { audit } = await import("../src/server/audit/audit");
  const hash = await hashPassword(password);

  await db.transaction(async (tx) => {
    const [u] = await tx.select({ id: user.id }).from(user).where(eq(user.email, email)).limit(1);
    const id = u?.id ?? randomUUID();
    if (u) {
      await tx.update(user).set({ role: "super_admin", status: "active", emailVerified: true, twoFactorEnabled: false }).where(eq(user.id, id));
      await tx.delete(twoFactor).where(eq(twoFactor.userId, id));
      await tx.update(account).set({ password: hash }).where(eq(account.userId, id));
    } else {
      await tx.insert(user).values({ id, email, name: nameParts.join(" ") || "System Owner", emailVerified: true, role: "super_admin", department: "IT" });
      await tx.insert(account).values({ id: randomUUID(), accountId: id, providerId: "credential", userId: id, password: hash });
    }
    await audit(tx, null, u ? "user.super_admin_rotate" : "user.super_admin_create", { targetType: "user", targetId: id });
  });
  console.log(`Super admin ready: ${email}. Sign in at /s/<STAFF_GATE_KEY> and enrol 2FA.`);
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
