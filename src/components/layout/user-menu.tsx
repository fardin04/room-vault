"use client";

import Link from "next/link";
import { DropdownMenu as M } from "radix-ui";
import { LogOut, Settings, ShieldCheck } from "lucide-react";
import { signOutAction } from "@/server/actions/account";

export function UserMenu({ name, email, roleLabel, settingsHref }: { name: string; email: string; roleLabel: string; settingsHref?: string }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
  return (
    <M.Root>
      <M.Trigger
        className="inline-flex size-9 items-center justify-center rounded-full border border-hairline-strong bg-raised font-mono text-xs font-medium text-fg transition-colors hover:border-fg-3"
        aria-label="Account menu"
      >
        {initials || "?"}
      </M.Trigger>
      <M.Portal>
        <M.Content align="end" sideOffset={8} className="z-50 min-w-60 rounded-card border border-hairline bg-surface p-1 shadow-float">
          <div className="px-3 py-2">
            <p className="truncate text-sm font-medium">{name}</p>
            <p className="truncate text-xs text-fg-3">{email}</p>
            <p className="mt-1 text-xs text-fg-2">{roleLabel}</p>
          </div>
          <M.Separator className="my-1 h-px bg-hairline" />
          {settingsHref ? (
            <>
              <M.Item asChild>
                <Link href={settingsHref} className="flex h-8 items-center gap-2 rounded-control px-3 text-sm outline-none data-[highlighted]:bg-raised">
                  <Settings className="size-4 text-fg-3" strokeWidth={1.5} aria-hidden />
                  Profile
                </Link>
              </M.Item>
              <M.Item asChild>
                <Link href="/settings/security" className="flex h-8 items-center gap-2 rounded-control px-3 text-sm outline-none data-[highlighted]:bg-raised">
                  <ShieldCheck className="size-4 text-fg-3" strokeWidth={1.5} aria-hidden />
                  Security
                </Link>
              </M.Item>
              <M.Separator className="my-1 h-px bg-hairline" />
            </>
          ) : null}
          <form action={signOutAction}>
            <M.Item asChild>
              <button type="submit" className="flex h-8 w-full items-center gap-2 rounded-control px-3 text-sm outline-none data-[highlighted]:bg-raised">
                <LogOut className="size-4 text-fg-3" strokeWidth={1.5} aria-hidden />
                Sign out
              </button>
            </M.Item>
          </form>
        </M.Content>
      </M.Portal>
    </M.Root>
  );
}
