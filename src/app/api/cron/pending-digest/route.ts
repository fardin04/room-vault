import { cronHandler } from "@/server/cron-auth";
import { pendingDigest } from "@/server/services/cron.service";

export const dynamic = "force-dynamic";
// Called every 4 hours by .github/workflows/pending-digest.yml (Vercel Hobby cron is daily only).
export const POST = cronHandler(pendingDigest);
