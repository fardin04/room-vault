import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardList } from "lucide-react";
import { EmptyState, Keycap, PageHeader, RoleBadge } from "@/components/ui/misc";
import { RoomPlate } from "@/components/ui/room-plate";
import { StatusPill } from "@/components/ui/status-pill";
import { MiniBar } from "@/components/rooms/mini-bar";
import { DecisionControls, SeriesControls } from "@/components/admin/decision-controls";
import { formatDate, formatRange, minuteOfDay } from "@/lib/format";
import { cn } from "@/lib/utils";
import { PURPOSE_LABEL } from "@/lib/validation/booking";
import { requireStaff } from "@/server/auth/session";
import { listRequests, type RequestFilter } from "@/server/services/admin-view.service";

export const metadata: Metadata = { title: "Requests" };

const STATUS = [
  { id: "pending", label: "Pending" },
  { id: "approved", label: "Approved" },
  { id: "decided", label: "Decided" },
  { id: "all", label: "All" },
] as const;
const TYPES = [
  { id: "", label: "All rooms" },
  { id: "classroom", label: "Classrooms" },
  { id: "lab", label: "Labs" },
  { id: "seminar_room", label: "Seminar rooms" },
];

export default async function AdminRequestsPage({ searchParams }: PageProps<"/admin/requests">) {
  const u = await requireStaff({ path: "/admin/requests" });
  const sp = await searchParams;
  const one = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : undefined);
  const status = (STATUS.find((s) => s.id === one("status"))?.id ?? "pending") as RequestFilter["status"];
  const type = TYPES.find((t) => t.id === one("type"))?.id || undefined;
  const rows = await listRequests(u, { status, type, role: one("role"), date: one("date") });
  const href = (k: string, v: string) => {
    const q = new URLSearchParams({ ...(status ? { status } : {}), ...(type ? { type } : {}), [k]: v });
    if (!v) q.delete(k);
    return `/admin/requests?${q}`;
  };
  const seriesCounts = new Map<string, number>();
  for (const r of rows) if (r.booking.seriesId && r.booking.status === "pending") seriesCounts.set(r.booking.seriesId, (seriesCounts.get(r.booking.seriesId) ?? 0) + 1);
  const seenSeries = new Set<string>();
  const now = new Date().getTime(); // per-request server render

  return (
    <>
      <PageHeader title="Requests" description={status === "pending" ? "Soonest first. Pending requests already hold their time." : undefined} />
      <div className="mb-6 flex flex-wrap items-center gap-2">
        {STATUS.map((s) => (
          <Link key={s.id} href={href("status", s.id)} className={cn("rounded-[14px] border px-3 py-1 text-[13px] transition-colors", s.id === status ? "border-accent bg-accent-soft font-medium text-fg" : "border-hairline text-fg-2 hover:text-fg")}>
            {s.label}
          </Link>
        ))}
        <span className="mx-2 h-5 w-px bg-hairline" aria-hidden />
        {TYPES.map((t) => (
          <Link key={t.id} href={href("type", t.id)} className={cn("rounded-[14px] border px-3 py-1 text-[13px] transition-colors", (t.id || undefined) === type ? "border-accent bg-accent-soft font-medium text-fg" : "border-hairline text-fg-2 hover:text-fg")}>
            {t.label}
          </Link>
        ))}
        {status === "pending" ? (
          <span className="ml-auto hidden items-center gap-1.5 text-xs text-fg-3 md:inline-flex">
            Focus a row, then <Keycap>A</Keycap> approve · <Keycap>R</Keycap> reject
          </span>
        ) : null}
      </div>

      {!rows.length ? (
        <EmptyState icon={ClipboardList} text={status === "pending" ? "No requests waiting" : "Nothing here"} />
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((r) => {
            const b = r.booking;
            const pending = b.status === "pending";
            const hoursLeft = (b.startAt.getTime() - now) / 3600000;
            const showSeries = b.seriesId && pending && !seenSeries.has(b.seriesId) && (seriesCounts.get(b.seriesId) ?? 0) > 1;
            if (b.seriesId) seenSeries.add(b.seriesId);
            return (
              <li key={b.id} data-request-row tabIndex={pending ? 0 : -1} className="rounded-card border border-hairline bg-surface p-4 outline-none focus-visible:ring-2 focus-visible:ring-accent">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <RoomPlate code={r.roomCode} />
                      <Link href={`/admin/requests/${b.id}`} className="text-sm font-medium underline-offset-4 hover:underline">
                        {b.title}
                      </Link>
                      {pending && hoursLeft < 6 ? <span className="rounded-plate bg-pending/10 px-1.5 py-0.5 text-xs font-medium text-pending">Starts in {hoursLeft < 1 ? `${Math.max(1, Math.round(hoursLeft * 60))} min` : `${Math.round(hoursLeft)} h`}</span> : null}
                      {!pending ? <StatusPill status={b.status} /> : null}
                    </div>
                    <p className="mt-1.5 font-mono text-xs text-fg-2">
                      {formatDate(b.startAt)} · {formatRange(b.startAt, b.endAt)} · {b.attendees}/{r.roomCapacity} people
                    </p>
                    <p className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px] text-fg-2">
                      {r.requesterName}
                      <RoleBadge role={r.requesterRole} unverified={r.requesterRole === "club_rep" && !r.clubVerified} />
                      {r.clubName ? <span>{r.isClubModerator ? `Moderator, ${r.clubName}` : r.clubName}</span> : null}
                      <span className="text-fg-3">· {PURPOSE_LABEL[b.purpose]}</span>
                    </p>
                    <div className="mt-3 max-w-md">
                      <MiniBar blocks={r.dayBlocks.filter((x) => !x.self).map((x) => ({ start: minuteOfDay(x.start), end: minuteOfDay(x.end) || 1440, status: x.status }))} highlight={{ start: minuteOfDay(b.startAt), end: minuteOfDay(b.endAt) || 1440 }} />
                    </div>
                  </div>
                  {pending ? <DecisionControls bookingId={b.id} version={b.version} code={b.code} keyboard /> : null}
                </div>
                {showSeries ? (
                  <div className="mt-3 border-t border-hairline pt-3">
                    <SeriesControls seriesId={b.seriesId!} weeks={seriesCounts.get(b.seriesId!)!} />
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
