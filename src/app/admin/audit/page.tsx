import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/ui/misc";
import { VerifyAuditButton } from "@/components/admin/system-tools";
import { formatDate, formatTime } from "@/lib/format";
import { auditFilterSchema } from "@/lib/validation/admin";
import { requireStaff } from "@/server/auth/session";
import { listAudit } from "@/server/services/audit-security.service";

export const metadata: Metadata = { title: "Audit log" };

export default async function AuditPage({ searchParams }: PageProps<"/admin/audit">) {
  const u = await requireStaff({ path: "/admin/audit" });
  const sp = await searchParams;
  const f = auditFilterSchema.parse({ actor: sp.actor, action: sp.action, cursor: sp.cursor });
  const { rows, nextCursor, scope } = await listAudit(u, f);
  const more = new URLSearchParams({ ...(f.actor ? { actor: f.actor } : {}), ...(f.action ? { action: f.action } : {}), cursor: String(nextCursor ?? "") });

  return (
    <>
      <PageHeader
        title="Audit log"
        description={scope === "all" ? "Every security-relevant action, chained with a keyed hash. Old entries cannot be changed." : "Your own actions. The super admin sees the full log."}
        actions={scope === "all" ? <VerifyAuditButton /> : undefined}
      />
      <form method="get" className="mb-4 flex flex-wrap gap-3">
        {scope === "all" ? <Input name="actor" defaultValue={f.actor} placeholder="Actor email" className="w-56" aria-label="Actor email" /> : null}
        <Input name="action" defaultValue={f.action} placeholder="Action, e.g. booking." className="w-56" aria-label="Action" />
        <Button type="submit" variant="secondary">
          <Search aria-hidden />
          Filter
        </Button>
      </form>
      <div className="overflow-x-auto rounded-card border border-hairline bg-surface">
        <table className="w-full text-left text-[13px]">
          <thead className="bg-raised text-fg-2">
            <tr>
              <th className="px-4 py-2.5 text-right font-medium">#</th>
              <th className="px-4 py-2.5 font-medium">Time</th>
              <th className="px-4 py-2.5 font-medium">Actor</th>
              <th className="px-4 py-2.5 font-medium">Action</th>
              <th className="px-4 py-2.5 font-medium">Target</th>
              <th className="px-4 py-2.5 font-medium">IP hash</th>
              <th className="px-4 py-2.5 font-medium">Hash</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {rows.map((r) => (
              <tr key={r.seq}>
                <td className="px-4 py-2 text-right font-mono">{r.seq}</td>
                <td className="whitespace-nowrap px-4 py-2 font-mono text-xs">
                  {formatDate(r.createdAt)}, {formatTime(r.createdAt)}
                </td>
                <td className="px-4 py-2">
                  {r.actorEmail ?? <span className="text-fg-3">System</span>}
                  {r.actorRole ? <span className="ml-1 text-xs text-fg-3">({r.actorRole.replace("_", " ")})</span> : null}
                </td>
                <td className="px-4 py-2 font-mono text-xs">{r.action}</td>
                <td className="px-4 py-2 text-xs text-fg-2">{r.targetType ? r.targetType + " " + (r.targetId?.slice(0, 8) ?? "") : "—"}</td>
                <td className="px-4 py-2 font-mono text-xs text-fg-3">{r.ipHmac?.slice(0, 10) ?? "—"}</td>
                <td className="px-4 py-2 font-mono text-xs text-fg-3">{r.hash.slice(0, 12)}</td>
              </tr>
            ))}
            {!rows.length ? (
              <tr>
                <td colSpan={7} className="px-4 py-6 text-center text-fg-3">
                  No entries
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
      {nextCursor ? (
        <div className="mt-4">
          <Button asChild variant="secondary" size="sm">
            <Link href={"/admin/audit?" + more.toString()}>Older entries</Link>
          </Button>
        </div>
      ) : null}
    </>
  );
}
