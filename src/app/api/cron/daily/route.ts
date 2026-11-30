import { cronHandler } from "@/server/cron-auth";
import { daily } from "@/server/services/cron.service";

export const dynamic = "force-dynamic";
// Vercel cron (vercel.json), 13:00 UTC = 7 PM Dhaka. Vercel sends Authorization: Bearer CRON_SECRET.
export const GET = cronHandler(daily);
