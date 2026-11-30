import Link from "next/link";
import { Bell } from "lucide-react";

/** Bell with the unread count (server-rendered; refreshed on navigation, live updates come in Phase 5). */
export function NotificationBell({ count, href }: { count: number; href: string }) {
  return (
    <Link
      href={href}
      className="relative inline-flex size-9 items-center justify-center rounded-control text-fg-2 transition-colors hover:bg-raised hover:text-fg"
      aria-label={count ? `Notifications, ${count} unread` : "Notifications"}
    >
      <Bell className="size-[18px]" strokeWidth={1.5} aria-hidden />
      {count ? (
        <span className="absolute top-1 right-1 min-w-4 rounded-full bg-accent px-1 text-center font-mono text-[10px] leading-4 text-accent-fg">
          {count > 99 ? "99+" : count}
        </span>
      ) : null}
    </Link>
  );
}
