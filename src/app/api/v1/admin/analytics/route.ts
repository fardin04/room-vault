import { handler } from "@/server/http";
import { NotFoundError } from "@/server/errors";
import { analytics, RANGES, toCsv, type Range } from "@/server/services/analytics.service";

export const GET = handler({ auth: true }, async ({ req, user }) => {
  const q = new URL(req.url).searchParams;
  const range = (RANGES.find((r) => String(r) === q.get("range")?.replace("d", "")) ?? 30) as Range;
  const data = await analytics(user, range);
  if (q.get("format") !== "csv") return Response.json(data);
  const table = q.get("table") ?? "utilisation";
  const csv = toCsv(data, table);
  if (!csv) throw new NotFoundError();
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="roomvault-${table}-${range}d.csv"`, "Cache-Control": "private, no-store" },
  });
});
