import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, Lightbulb } from "lucide-react";
import { EmptyState, PageHeader, RoleBadge } from "@/components/ui/misc";
import { RoomPlate } from "@/components/ui/room-plate";
import { AiAdvisor } from "@/components/admin/ai-advisor";
import { formatDate, formatRange } from "@/lib/format";
import { PURPOSE_LABEL } from "@/lib/validation/booking";
import { requireStaff } from "@/server/auth/session";
import { listRequests } from "@/server/services/admin-view.service";

export const metadata: Metadata = { title: "AI advisor" };

export default async function AiAdvisorPage() {
  const u = await requireStaff({ path: "/admin/ai" });
  const now = new Date().getTime();
  const rows = (await listRequests(u, { status: "pending" })).filter((r) => r.booking.startAt.getTime() > now);

  return (
    <div className="max-w-4xl">
      <PageHeader
        title="AI advisor"
        description="Run an audit on any pending request to see whether its time suits campus attendance, with free alternatives that fit the rules. Only when you need it; nothing is sent to the requester."
      />
      {rows.length ? (
        <ul className="flex flex-col gap-3">
          {rows.map((r) => (
            <li key={r.booking.id}>
              <details className="group rounded-card border border-hairline bg-surface">
                <summary className="flex list-none flex-wrap items-center gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                  <ChevronRight className="size-4 shrink-0 text-fg-3 transition-transform group-open:rotate-90" aria-hidden />
                  <RoomPlate code={r.roomCode} />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{r.booking.title}</span>
                  <span className="font-mono text-[13px] text-fg-2">
                    {formatDate(r.booking.startAt)} · {formatRange(r.booking.startAt, r.booking.endAt)}
                  </span>
                  <span className="text-[13px] text-accent">Run audit</span>
                </summary>
                <div className="flex flex-col gap-4 border-t border-hairline px-4 py-4">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px] text-fg-2">
                    <RoleBadge role={r.requesterRole} unverified={r.requesterRole === "club_rep" && !r.clubVerified} />
                    <span>{PURPOSE_LABEL[r.booking.purpose]}</span>
                    <span>
                      {r.booking.attendees} of {r.roomCapacity} seats
                    </span>
                    <Link href={`/admin/requests/${r.booking.id}`} className="underline-offset-4 hover:text-fg hover:underline">
                      Open request
                    </Link>
                  </div>
                  <AiAdvisor bookingId={r.booking.id} />
                </div>
              </details>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState icon={Lightbulb} text="No upcoming pending requests to audit." />
      )}
    </div>
  );
}
