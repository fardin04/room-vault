"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

type Sub = { channel: string; events: Record<string, string | null> };

const POLL_MS = 15_000;

/**
 * Keeps a server-rendered page fresh. Subscribes to Pusher channels and calls router.refresh() on events
 * (optionally with a toast). When Pusher is not configured or the connection is down, it refreshes every
 * 15 s instead, so the page still updates (graceful degradation).
 */
export function LiveRefresh({ subs, poll = true }: { subs: Sub[]; poll?: boolean }) {
  const router = useRouter();
  const key = process.env.NEXT_PUBLIC_PUSHER_KEY;
  const cluster = process.env.NEXT_PUBLIC_PUSHER_CLUSTER ?? "ap1";
  const subsKey = JSON.stringify(subs);
  const connected = useRef(false);

  useEffect(() => {
    const list = JSON.parse(subsKey) as Sub[];
    let cleanup = () => {};
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const refresh = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const schedulePoll = () => {
      if (!poll) return;
      timer = setTimeout(() => {
        if (!connected.current) refresh();
        schedulePoll();
      }, POLL_MS);
    };
    schedulePoll();

    if (key && list.length) {
      import("pusher-js").then(({ default: Pusher }) => {
        if (cancelled) return;
        const pusher = new Pusher(key, { cluster, channelAuthorization: { endpoint: "/api/realtime/auth", transport: "ajax" } });
        pusher.connection.bind("state_change", ({ current }: { current: string }) => {
          connected.current = current === "connected";
        });
        for (const s of list) {
          const ch = pusher.subscribe(s.channel);
          for (const [event, message] of Object.entries(s.events)) {
            ch.bind(event, () => {
              if (message) toast(message);
              router.refresh();
            });
          }
        }
        cleanup = () => pusher.disconnect();
      });
    }
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      cleanup();
    };
  }, [subsKey, key, cluster, poll, router]);

  return null;
}
