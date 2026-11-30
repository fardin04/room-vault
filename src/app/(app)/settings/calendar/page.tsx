import type { Metadata } from "next";
import { formatDate } from "@/lib/format";
import { requireUser } from "@/server/auth/session";
import { feedStatus } from "@/server/services/calendar.service";
import { FeedControls } from "./feed-controls";

export const metadata: Metadata = { title: "Calendar feed" };

export default async function CalendarSettingsPage() {
  const u = await requireUser("/settings/calendar");
  const status = await feedStatus(u);
  return (
    <section className="flex flex-col gap-4">
      <div>
        <h2 className="text-base font-medium">Live calendar feed</h2>
        <p className="mt-1 text-[13px] text-fg-2">
          A private link that Google Calendar, Apple Calendar or Outlook can subscribe to. Your upcoming approved bookings appear as confirmed and pending ones as tentative, and
          changes show up automatically.
        </p>
      </div>
      <p className="text-sm">
        {status.active ? (
          <>
            Feed is on, created <span className="font-mono">{formatDate(status.createdAt)}</span>. The link was shown once; make a new one if you lost it.
          </>
        ) : (
          "No feed yet."
        )}
      </p>
      <FeedControls active={status.active} />
      <div className="rounded-card border border-hairline bg-surface p-4 text-[13px] text-fg-2">
        <p className="font-medium text-fg">Add it to Google Calendar</p>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>Copy the feed link.</li>
          <li>Open calendar.google.com → Other calendars → + → From URL.</li>
          <li>Paste the link and choose Add calendar. Google refreshes it every few hours.</li>
        </ol>
        <p className="mt-3">Anyone with the link can see your booking times, so keep it private. Making a new link turns the old one off.</p>
      </div>
    </section>
  );
}
