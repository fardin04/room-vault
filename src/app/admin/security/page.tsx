import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/misc";
import Link from "next/link";
import { StatTile } from "@/components/admin/stat-tile";
import { TrendLine } from "@/components/admin/charts";
import { cn } from "@/lib/utils";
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

export default async function SecurityPage({ searchParams }: PageProps<"/admin/security">) {
  const u = await requireStaff({ superOnly: true, path: "/admin/security" });
  const s = await securityOverview(u);
  const sp = await searchParams;
  const selected = EVENT_TYPES.find((t) => t === sp.type) ?? "login_failed";
  // Last 7 Dhaka days, zero-filled, for the selected event type.
  const days = Array.from({ length: 7 }, (_, i) => new Date(new Date().getTime() + 6 * 3600000 - (6 - i) * 86400000).toISOString().slice(0, 10));
  const series = days.map((d) => ({
    label: d.slice(8, 10) + "/" + d.slice(5, 7),
    value: s.daily.filter((x) => x.day === d && x.type === selected).reduce((n, x) => n + x.n, 0),
  }));
  return (
    <>
      <PageHeader title="Security" description="Last 24 hours. IP addresses are stored only as keyed hashes." />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-5">
        {EVENT_TYPES.map((t) => (
          <StatTile key={t} label={LABEL[t]} value={s.last24[t] ?? 0} change={delta(s.last24[t] ?? 0, s.prev24[t] ?? 0)} />
        ))}
      </div>
      <section className="mt-10 rounded-card border border-hairline bg-surface p-5">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3">
          <h2 className="text-base font-medium">{LABEL[selected]}, last 7 days</h2>
          <div className="flex flex-wrap gap-1.5">
            {EVENT_TYPES.map((t) => (
              <Link
                key={t}
                href={"/admin/security?type=" + t}
                aria-current={t === selected ? "true" : undefined}
                className={cn("rounded-[12px] border px-2.5 py-0.5 text-xs", t === selected ? "border-accent bg-accent-soft font-medium" : "border-hairline text-fg-2 hover:text-fg")}
              >
                {LABEL[t]}
              </Link>
            ))}
          </div>
        </div>
        <TrendLine data={series} unit="events" />
      </section>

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
