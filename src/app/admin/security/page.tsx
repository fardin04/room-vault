import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/misc";
import { StatTile } from "@/components/admin/stat-tile";
import { formatDate, formatTime } from "@/lib/format";
import { requireStaff } from "@/server/auth/session";
import { EVENT_TYPES, securityOverview } from "@/server/services/audit-security.service";

export const metadata: Metadata = { title: "Security" };

const LABEL: Record<string, string> = {
  login_failed: "Failed sign-ins",
  account_locked: "Accounts locked",
  rate_limited: "Rate-limit hits",
  forbidden_access: "Forbidden access",
  gate_probe: "Staff gate probes",
  captcha_failed: "Captcha failures",
  otp_failed: "Wrong email codes",
  csrf_blocked: "Cross-site requests blocked",
  totp_failed: "Wrong authenticator codes",
};

const delta = (now: number, before: number) =>
  now === before ? "Same as the previous 24 h" : Math.abs(now - before) + (now > before ? " more" : " fewer") + " than the previous 24 h";

export default async function SecurityPage() {
  const u = await requireStaff({ superOnly: true, path: "/admin/security" });
  const s = await securityOverview(u);
  return (
    <>
      <PageHeader title="Security" description="Last 24 hours. IP addresses are stored only as keyed hashes." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-5">
        {EVENT_TYPES.map((t) => (
          <StatTile key={t} label={LABEL[t]} value={s.last24[t] ?? 0} change={delta(s.last24[t] ?? 0, s.prev24[t] ?? 0)} />
        ))}
      </div>
      <section className="mt-10">
        <h2 className="mb-3 text-base font-medium">Latest events</h2>
        <div className="overflow-x-auto rounded-card border border-hairline bg-surface">
          <table className="w-full text-left text-[13px]">
            <thead className="bg-raised text-fg-2">
              <tr>
                <th className="px-4 py-2.5 font-medium">Time</th>
                <th className="px-4 py-2.5 font-medium">Event</th>
                <th className="px-4 py-2.5 font-medium">Where</th>
                <th className="px-4 py-2.5 font-medium">IP hash</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-hairline">
              {s.latest.map((e) => (
                <tr key={e.id}>
                  <td className="whitespace-nowrap px-4 py-2 font-mono text-xs">
                    {formatDate(e.createdAt)}, {formatTime(e.createdAt)}
                  </td>
                  <td className="px-4 py-2">{LABEL[e.type] ?? e.type}</td>
                  <td className="px-4 py-2 font-mono text-xs text-fg-2">{e.path ?? "—"}</td>
                  <td className="px-4 py-2 font-mono text-xs text-fg-3">{e.ipHmac?.slice(0, 10) ?? "—"}</td>
                </tr>
              ))}
              {!s.latest.length ? (
                <tr>
                  <td colSpan={4} className="px-4 py-6 text-center text-fg-3">
                    No security events yet
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
