import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, DoorOpen, LayoutGrid, List } from "lucide-react";
import { EmptyState, RoomTypeLabel } from "@/components/ui/misc";
import { RoomPlate } from "@/components/ui/room-plate";
import { MiniBar } from "@/components/rooms/mini-bar";
import { RoomFilters } from "@/components/rooms/room-filters";
import { DayTimeline } from "@/components/booking/day-timeline";
import { hhmmToMinutes, toTimelineBlocks } from "@/components/booking/blocks";
import { formatDate, minuteOfDay } from "@/lib/format";
import { cn } from "@/lib/utils";
import { FEATURE_LABEL, roomSearchSchema } from "@/lib/validation/booking";
import { searchRooms, todayKey } from "@/server/services/room.service";

export const metadata: Metadata = { title: "Find a room" };

export default async function RoomsPage({ searchParams }: PageProps<"/rooms">) {
  const raw = await searchParams;
  const q = roomSearchSchema.parse(Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v])));
  const { dateKey, rooms } = await searchRooms(q);
  const view = q.view ?? "list";
  const params = new URLSearchParams(Object.entries(raw).flatMap(([k, v]) => (typeof v === "string" && k !== "view" ? [[k, v]] : [])));
  const viewHref = (v: string) => `/rooms?${new URLSearchParams([...params, ["view", v]])}`;
  const range = q.from && q.to ? { start: hhmmToMinutes(q.from), end: hhmmToMinutes(q.to) } : undefined;
  const dayStart = new Date(`${dateKey}T00:00:00+06:00`).toISOString();
  const isToday = dateKey === todayKey();

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-16 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 pt-10 pb-6">
        <div>
          <h1 className="text-[28px] font-medium leading-8">Find a room</h1>
          <p className="mt-2 text-sm text-fg-2">
            {formatDate(`${dateKey}T12:00:00+06:00`)} · <span className="font-mono">{rooms.length}</span> room{rooms.length === 1 ? "" : "s"}
            {range ? ` · ${rooms.filter((r) => r.isFree).length} free for your time` : ""}
          </p>
        </div>
        <div className="flex rounded-control border border-hairline p-0.5" role="group" aria-label="View">
          {(["list", "grid"] as const).map((v) => (
            <Link
              key={v}
              href={viewHref(v)}
              aria-current={view === v ? "page" : undefined}
              className={cn("inline-flex h-8 items-center gap-1.5 rounded-[6px] px-3 text-[13px]", view === v ? "bg-raised font-medium text-fg" : "text-fg-2 hover:text-fg")}
            >
              {v === "list" ? <List className="size-4" aria-hidden /> : <LayoutGrid className="size-4" aria-hidden />}
              {v === "list" ? "List" : "Day grid"}
            </Link>
          ))}
        </div>
      </div>

      <RoomFilters q={q} dateKey={dateKey} />

      <div className="mt-6">
        {!rooms.length ? (
          <EmptyState icon={DoorOpen} text="No rooms match these filters" action={<Link href="/rooms" className="text-sm text-accent hover:underline">Clear filters</Link>} />
        ) : view === "grid" ? (
          <div className="rounded-panel border border-hairline bg-surface p-4">
            <DayTimeline
              rows={rooms.map((r) => ({ id: r.id, code: r.code, blocks: toTimelineBlocks(r.blocks, dayStart) }))}
              now={isToday ? minuteOfDay(new Date()) : undefined}
              labelStep={1}
            />
          </div>
        ) : (
          <div className="overflow-x-auto rounded-card border border-hairline bg-surface">
            <table className="w-full text-left text-[13px]">
              <thead className="bg-raised text-fg-2">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Room</th>
                  <th className="px-4 py-2.5 font-medium">Type</th>
                  <th className="px-4 py-2.5 text-right font-medium">Seats</th>
                  <th className="hidden px-4 py-2.5 font-medium md:table-cell">Has</th>
                  <th className="w-[28%] px-4 py-2.5 font-medium">{isToday ? "Today" : "That day"}, 7 AM – 10 PM</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {rooms.map((r) => (
                  <tr key={r.id} className="transition-colors hover:bg-raised/60">
                    <td className="px-4 py-3">
                      <Link href={`/rooms/${r.id}?date=${dateKey}`} className="flex items-center gap-3">
                        <RoomPlate code={r.code} />
                        <span className="text-sm text-fg underline-offset-4 hover:underline">{r.name}</span>
                      </Link>
                      {r.isFree ? (
                        <span className="mt-1.5 inline-flex items-center gap-1 text-xs text-approved">
                          <CheckCircle2 className="size-3.5" aria-hidden />
                          Free for your time
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <RoomTypeLabel type={r.type} />
                    </td>
                    <td className="px-4 py-3 text-right font-mono">{r.capacity}</td>
                    <td className="hidden px-4 py-3 text-fg-2 md:table-cell">{r.features.map((f) => FEATURE_LABEL[f as keyof typeof FEATURE_LABEL] ?? f).join(", ")}</td>
                    <td className="px-4 py-3">
                      <MiniBar blocks={toTimelineBlocks(r.blocks, dayStart)} open={hhmmToMinutes(r.openTime)} close={hhmmToMinutes(r.closeTime)} highlight={range} />
                      <span className="sr-only">{r.blocks.length ? `${r.blocks.length} booked or pending periods` : "Nothing booked"}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
