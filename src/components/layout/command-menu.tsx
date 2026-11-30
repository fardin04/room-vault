"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { Dialog as D } from "radix-ui";
import { CalendarDays, CornerDownLeft, DoorOpen, FileText, Search } from "lucide-react";
import { Keycap } from "@/components/ui/misc";
import { quickSearchAction } from "@/server/actions/search";

type Results = Awaited<ReturnType<typeof quickSearchAction>>;

const itemCls = "flex h-9 cursor-pointer items-center gap-2 rounded-control px-2 text-sm text-fg-2 data-[selected=true]:bg-raised data-[selected=true]:text-fg";

/** Ctrl/⌘K: jump to a page, a room by code, or a booking by code. */
export function CommandMenu({ pages, bookingBase }: { pages: { href: string; label: string }[]; bookingBase: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [res, setRes] = useState<Results>({ rooms: [], bookings: [] });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    if (q.trim().length < 2) return;
    const t = setTimeout(async () => setRes(await quickSearchAction(q)), 200);
    return () => clearTimeout(t);
  }, [q]);

  const go = (href: string) => {
    setOpen(false);
    setQ("");
    router.push(href);
  };
  const showResults = q.trim().length >= 2;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hidden h-9 items-center gap-2 rounded-control border border-hairline px-3 text-[13px] text-fg-3 transition-colors hover:border-hairline-strong hover:text-fg-2 md:inline-flex"
      >
        <Search className="size-4" strokeWidth={1.5} aria-hidden />
        Search
        <Keycap className="ml-4">Ctrl K</Keycap>
      </button>
      <D.Root open={open} onOpenChange={setOpen}>
        <D.Portal>
          <D.Overlay className="fixed inset-0 z-50 bg-black/40" />
          <D.Content className="fixed top-[15vh] left-1/2 z-50 w-[calc(100%-32px)] max-w-lg -translate-x-1/2 overflow-hidden rounded-panel border border-hairline bg-surface shadow-float">
            <D.Title className="sr-only">Search</D.Title>
            <Command shouldFilter={!showResults} label="Search RoomVault">
              <div className="flex items-center gap-2 border-b border-hairline px-4">
                <Search className="size-4 text-fg-3" strokeWidth={1.5} aria-hidden />
                <Command.Input value={q} onValueChange={setQ} placeholder="Room code, booking code or page" className="h-12 flex-1 bg-transparent text-sm text-fg outline-none placeholder:text-fg-3" />
              </div>
              <Command.List className="max-h-80 overflow-y-auto p-2">
                <Command.Empty className="px-2 py-6 text-center text-[13px] text-fg-3">Nothing found</Command.Empty>
                {showResults && res.rooms.length ? (
                  <Command.Group heading="Rooms" className="text-xs text-fg-3 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5">
                    {res.rooms.map((r) => (
                      <Command.Item key={r.id} value={`room ${r.code} ${r.name}`} onSelect={() => go(`/rooms/${r.id}`)} className={itemCls}>
                        <DoorOpen className="size-4 text-fg-3" strokeWidth={1.5} aria-hidden />
                        <span className="font-mono text-fg">{r.code}</span> {r.name}
                      </Command.Item>
                    ))}
                  </Command.Group>
                ) : null}
                {showResults && res.bookings.length ? (
                  <Command.Group heading="Bookings" className="text-xs text-fg-3 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5">
                    {res.bookings.map((b) => (
                      <Command.Item key={b.id} value={`booking ${b.code} ${b.title}`} onSelect={() => go(`${bookingBase}/${b.id}`)} className={itemCls}>
                        <CalendarDays className="size-4 text-fg-3" strokeWidth={1.5} aria-hidden />
                        <span className="font-mono text-fg">{b.code}</span> <span className="truncate">{b.title}</span>
                      </Command.Item>
                    ))}
                  </Command.Group>
                ) : null}
                <Command.Group heading="Pages" className="text-xs text-fg-3 [&_[cmdk-group-heading]]:px-2 [&_[cmdk-group-heading]]:py-1.5">
                  {pages.map((i) => (
                      <Command.Item key={i.href} value={`page ${i.label}`} onSelect={() => go(i.href)} className={itemCls}>
                        <FileText className="size-4 text-fg-3" strokeWidth={1.5} aria-hidden />
                        {i.label}
                      </Command.Item>
                  ))}
                </Command.Group>
              </Command.List>
              <div className="flex items-center gap-2 border-t border-hairline px-4 py-2 text-xs text-fg-3">
                <CornerDownLeft className="size-3.5" aria-hidden /> to open · <Keycap>Esc</Keycap> to close
              </div>
            </Command>
          </D.Content>
        </D.Portal>
      </D.Root>
    </>
  );
}
