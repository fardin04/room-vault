import Link from "next/link";
import { Inbox } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/misc";
import { formatDate, formatTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { markReadAction } from "@/server/actions/notifications";

type Item = { id: string; title: string; body: string; link: string | null; readAt: Date | null; createdAt: Date };

export function NotificationList({ items }: { items: Item[] }) {
  const unread = items.filter((n) => !n.readAt).length;
  return (
    <>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-[13px] text-fg-2">
          <span className="font-mono">{unread}</span> unread
        </p>
        {unread ? (
          <form action={markReadAction}>
            <input type="hidden" name="id" value="all" />
            <Button type="submit" variant="secondary" size="sm">
              Mark all as read
            </Button>
          </form>
        ) : null}
      </div>
      {!items.length ? (
        <EmptyState icon={Inbox} text="No notifications yet" />
      ) : (
        <ul className="divide-y divide-hairline rounded-card border border-hairline bg-surface">
          {items.map((n) => (
            <li key={n.id} className={cn("flex items-start gap-4 px-5 py-4", !n.readAt && "bg-accent-soft/40")}>
              <span className={cn("mt-2 size-1.5 shrink-0 rounded-full", n.readAt ? "bg-transparent" : "bg-accent")} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{n.link ? <Link href={n.link} className="underline-offset-4 hover:underline">{n.title}</Link> : n.title}</p>
                <p className="mt-0.5 text-[13px] text-fg-2">{n.body}</p>
                <p className="mt-1 font-mono text-xs text-fg-3">
                  {formatDate(n.createdAt)}, {formatTime(n.createdAt)}
                  {!n.readAt ? <span className="sr-only">, unread</span> : null}
                </p>
              </div>
              {!n.readAt ? (
                <form action={markReadAction}>
                  <input type="hidden" name="id" value={n.id} />
                  <Button type="submit" variant="ghost" size="sm">
                    Mark read
                  </Button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
