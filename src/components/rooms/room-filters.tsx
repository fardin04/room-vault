import Link from "next/link";
import { Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label, NativeSelect } from "@/components/ui/input";
import { FEATURE_LABEL, ROOM_FEATURES, type RoomSearch } from "@/lib/validation/booking";

const TIMES = Array.from({ length: (22 - 7) * 4 + 1 }, (_, i) => {
  const m = 7 * 60 + i * 15;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
});

/** Plain GET form: every filter lives in the URL, so results are shareable and the back button works. */
export function RoomFilters({ q, dateKey }: { q: RoomSearch; dateKey: string }) {
  return (
    <form method="get" action="/rooms" className="sticky top-14 z-30 -mx-4 border-b border-hairline bg-bg/95 px-4 py-4 lg:-mx-8 lg:px-8">
      {q.view ? <input type="hidden" name="view" value={q.view} /> : null}
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="f-type">Type</Label>
          <NativeSelect id="f-type" name="type" defaultValue={q.type ?? ""} className="w-40">
            <option value="">All rooms</option>
            <option value="classroom">Classroom</option>
            <option value="lab">Lab</option>
            <option value="seminar_room">Seminar room</option>
          </NativeSelect>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="f-date">Date</Label>
          <Input id="f-date" type="date" name="date" defaultValue={dateKey} className="w-40" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="f-from">From</Label>
          <NativeSelect id="f-from" name="from" defaultValue={q.from ?? ""} className="w-28 font-mono">
            <option value="">Any</option>
            {TIMES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </NativeSelect>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="f-to">To</Label>
          <NativeSelect id="f-to" name="to" defaultValue={q.to ?? ""} className="w-28 font-mono">
            <option value="">Any</option>
            {TIMES.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </NativeSelect>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="f-cap">People</Label>
          <Input id="f-cap" type="number" name="capacity" min={1} max={1000} defaultValue={q.capacity ?? ""} className="w-24 font-mono" />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="f-feat">Needs</Label>
          <NativeSelect id="f-feat" name="features" defaultValue={q.features[0] ?? ""} className="w-40">
            <option value="">Anything</option>
            {ROOM_FEATURES.map((f) => (
              <option key={f} value={f}>
                {FEATURE_LABEL[f]}
              </option>
            ))}
          </NativeSelect>
        </div>
        <Button type="submit">
          <Search aria-hidden />
          Search
        </Button>
        <Link href="/rooms" className="pb-2 text-[13px] text-fg-2 underline-offset-4 hover:text-fg hover:underline">
          Clear filters
        </Link>
      </div>
    </form>
  );
}
