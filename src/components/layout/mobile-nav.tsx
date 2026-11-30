"use client";

import { useState } from "react";
import { Dialog as D } from "radix-ui";
import { Menu, X } from "lucide-react";
import { Logo } from "./logo";
import { SidebarNav } from "./sidebar";
import type { NavSection } from "./nav";

export function MobileNav({ sections, home }: { sections: NavSection[]; home: string }) {
  const [open, setOpen] = useState(false);
  return (
    <D.Root open={open} onOpenChange={setOpen}>
      <D.Trigger
        className="inline-flex size-9 items-center justify-center rounded-control text-fg-2 hover:bg-raised lg:hidden"
        aria-label="Open menu"
      >
        <Menu className="size-[18px]" strokeWidth={1.5} />
      </D.Trigger>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <D.Content className="fixed inset-y-0 left-0 z-50 flex w-[280px] flex-col border-r border-hairline bg-bg-deep px-4">
          <D.Title className="sr-only">Menu</D.Title>
          <div className="flex h-14 items-center justify-between px-2">
            <Logo href={home} />
            <D.Close className="rounded-plate p-1 text-fg-3 hover:text-fg" aria-label="Close menu">
              <X className="size-4" />
            </D.Close>
          </div>
          <div className="mt-4">
            <SidebarNav sections={sections} onNavigate={() => setOpen(false)} />
          </div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
