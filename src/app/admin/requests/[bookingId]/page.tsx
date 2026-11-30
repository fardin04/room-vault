import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Lock } from "lucide-react";
import { RoleBadge } from "@/components/ui/misc";
import { RoomPlate } from "@/components/ui/room-plate";
import { StatusPill } from "@/components/ui/status-pill";
import { DayTimeline } from "@/components/booking/day-timeline";
import { DecisionControls, RevokeDialog } from "@/components/admin/decision-controls";
import { ClubVerifyButton, AdminRescheduleForm } from "@/components/admin/request-tools";
import { AiAdvisor } from "@/components/admin/ai-advisor";
import { formatDate, formatRange, formatTime, minuteOfDay } from "@/lib/format";
import { PURPOSE_LABEL } from "@/lib/validation/booking";
import { requireStaff } from "@/server/auth/session";
import { NotFoundError } from "@/server/errors";
import { requestMeta } from "@/server/security/request";
import { getRequestDetail } from "@/server/services/admin-view.service";

export const metadata: Metadata = { title: "Request" };

export default async function AdminRequestDetailPage({ params }: PageProps<"/admin/requests/[bookingId]">) {
  const { bookingId } = await params;
  const u = await requireStaff({ path: "/admin/requests" });
  let d: Awaited<ReturnType<typeof getRequestDetail>>;
  try {
    if (!/^[0-9a-f-]{36}$/i.test(bookingId)) throw new NotFoundError();
    d = await getRequestDetail(u, bookingId, await requestMeta());
  } catch (e) {
    if (e instanceof NotFoundError) notFound();
    throw e;
  }
  const b = d.booking;
  const minsLeft = Math.round((b.startAt.getTime() - new Date().getTime()) / 60000);
  const dayStart = new Date(`${d.dateKey}T00:00:00+06:00`).toISOString();
  const toMin = (iso: string) => (iso < dayStart ? 0 : minuteOfDay(iso) || 1440);

  return (
    <div className="max-w-5xl">
      <Link href="/admin/requests" className="text-[13px] text-fg-2 underline-offset-4 hover:text-fg hover:underline">
        Requests
      </Link>
      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <RoomPlate code={d.roomCode} size="lg" />
            <h1 className="text-[28px] font-medium leading-8">{b.title}</h1>
          </div>
          <p className="mt-2 font-mono text-[13px] text-fg-2">
            {b.code} · {formatDate(b.startAt)} · {formatRange(b.startAt, b.endAt)}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <StatusPill status={b.status} />
          {b.status === "pending" ? <DecisionControls bookingId={b.id} version={b.version} code={b.code} /> : null}
          {b.status === "approved" && minsLeft > 0 ? <RevokeDialog bookingId={b.id} code={b.code} roomCode={d.roomCode} emergency={minsLeft < 60} /> : null}
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_320px]">
        <div className="flex min-w-0 flex-col gap-8">
          <section>
            <h2 className="mb-3 text-base font-medium">The room that day</h2>
            <div className="rounded-panel border border-hairline bg-bg-deep p-4">
              <DayTimeline
                rows={[{ id: b.roomId, code: d.roomCode, blocks: d.dayBlocks.filter((x) => !x.self).map((x) => ({ start: toMin(x.start), end: toMin(x.end), status: x.status })) }]}
                open={d.room ? Number(d.room.openTime.slice(0, 2)) * 60 + Number(d.room.openTime.slice(3, 5)) : undefined}
                close={d.room ? Number(d.room.closeTime.slice(0, 2)) * 60 + Number(d.room.closeTime.slice(3, 5)) : undefined}
                selection={{ start: minuteOfDay(b.startAt), end: minuteOfDay(b.endAt) || 1440 }}
                labelStep={1}
                showLegend={false}
              />
            </div>
          </section>

          <dl className="divide-y divide-hairline rounded-card border border-hairline bg-surface">
            {(
              [
                ["Purpose", PURPOSE_LABEL[b.purpose]],
                ["People", `${b.attendees} of ${d.roomCapacity} seats`],
                ...(b.description ? [["Details", b.description]] : []),
                ...(b.decisionNote ? [["Decision note", b.decisionNote]] : []),
                ...(b.cancelReason ? [["Cancel reason", b.cancelReason]] : []),
                ...(b.revokeReason ? [["Revoke reason", `${b.revokeReason}${b.isEmergencyRevoke ? " (emergency)" : ""}`]] : []),
              ] as [string, string][]
            ).map(([k, v]) => (
              <div key={k} className="grid gap-1 px-5 py-3 sm:grid-cols-[140px_1fr]">
                <dt className="text-[13px] text-fg-2">{k}</dt>
                <dd className="text-sm">{v}</dd>
              </div>
            ))}
          </dl>

          {(b.status === "pending" || b.status === "approved") && minsLeft > 0 ? (
            <section>
              <h2 className="mb-1 text-base font-medium">Campus presence advice</h2>
              <p className="mb-4 text-[13px] text-fg-2">Optional. Run it when you want to suggest a time with more students on campus; contact the requester yourself.</p>
              <AiAdvisor bookingId={b.id} />
            </section>
          ) : null}

          {b.status === "pending" || b.status === "approved" ? (
            <section>
              <h2 className="mb-1 text-base font-medium">Move to another time</h2>
              <p className="mb-4 text-[13px] text-fg-2">Keeps its status. The requester is emailed. Lead time and quota do not apply to staff moves.</p>
              <AdminRescheduleForm bookingId={b.id} dateKey={d.dateKey} start={minuteOfDay(b.startAt)} end={minuteOfDay(b.endAt) || 1440} />
            </section>
          ) : null}

          <section>
            <h2 className="mb-3 text-base font-medium">History</h2>
            <ol className="flex flex-col gap-3">
              {d.events.map((e) => (
                <li key={e.id} className="text-sm">
                  <span className="capitalize">{e.toStatus}</span> <span className="text-fg-2">by {e.by}</span>
                  <span className="ml-2 font-mono text-xs text-fg-3">
                    {formatDate(e.at)}, {formatTime(e.at)}
                  </span>
                  {e.note ? <p className="text-[13px] text-fg-2">{e.note}</p> : null}
                </li>
              ))}
            </ol>
          </section>
        </div>

        <aside className="flex flex-col gap-4">
          <section className="rounded-card border border-hairline bg-surface p-5">
            <h2 className="text-sm font-medium">Requester</h2>
            <p className="mt-3 text-sm">{d.requesterName}</p>
            <p className="text-[13px] text-fg-2">{d.requesterEmail}</p>
            <div className="mt-2">
              <RoleBadge role={d.requesterRole} unverified={d.requesterRole === "club_rep" && !d.clubVerified} />
            </div>
            {d.clubName ? <p className="mt-2 text-[13px] text-fg-2">{d.isClubModerator ? `Moderator, ${d.clubName}` : d.clubName}</p> : null}
            <p className="mt-2 text-[13px] text-fg-2">Department: {d.department || "—"}</p>
            <div className="mt-4 border-t border-hairline pt-3">
              <p className="flex items-center gap-1.5 text-xs text-fg-3">
                <Lock className="size-3.5" aria-hidden />
                Decrypted for staff · this view is logged
              </p>
              <p className="mt-2 text-[13px]">
                University ID: <span className="font-mono">{d.pii.universityId ?? "—"}</span>
              </p>
              <p className="text-[13px]">
                Phone: <span className="font-mono">{d.pii.phone ?? "—"}</span>
              </p>
            </div>
            {d.requesterRole === "club_rep" ? (
              <div className="mt-4 border-t border-hairline pt-3">
                <ClubVerifyButton userId={d.requesterId} verified={d.clubVerified} />
              </div>
            ) : null}
          </section>
        </aside>
      </div>
    </div>
  );
}
