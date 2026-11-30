// CLI audit chain check: pnpm audit:verify. Exits 1 if the chain is broken.
import { config } from "dotenv";

config({ path: [".env.local", ".env"], quiet: true });

async function main() {
  const { verifyAuditChain } = await import("../src/server/audit/verify");
  const r = await verifyAuditChain();
  if (r.ok) console.log(`Chain intact: ${r.checked} entries verified.`);
  else console.log(`Chain BROKEN at entry #${r.brokenAtSeq} (${r.checked} entries verified before it).`);
  process.exit(r.ok ? 0 : 1);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
