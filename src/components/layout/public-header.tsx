import Link from "next/link";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { Button } from "@/components/ui/button";

/** `home` is the signed-in user's dashboard. Never set for staff: the public site must not point at the staff area. */
export function PublicHeader({ home }: { home?: string }) {
  return (
    <header className="border-b border-hairline">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center gap-6 px-4 lg:px-8">
        <Logo />
        <nav className="hidden items-center gap-6 text-sm text-fg-2 sm:flex">
          <Link href="/rooms" className="transition-colors hover:text-fg">
            Rooms
          </Link>
          <Link href="/security" className="transition-colors hover:text-fg">
            Security
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <ThemeToggle />
          {home ? (
            <Button asChild size="sm" variant="secondary">
              <Link href={home}>My dashboard</Link>
            </Button>
          ) : (
            <>
              <Link href="/login" className="hidden px-2 text-sm text-fg-2 transition-colors hover:text-fg sm:inline">
                Sign in
              </Link>
              <Button asChild size="sm">
                <Link href="/register">Create account</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-hairline">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-4 py-8 text-[13px] text-fg-3 lg:px-8">
        <span>© 2026 RoomVault · Team 404 Mafia · Presidency University · All rights reserved</span>
        <div className="flex gap-6">
          <Link href="/rooms" className="hover:text-fg">Rooms</Link>
          <Link href="/security" className="hover:text-fg">How we protect your data</Link>
        </div>
      </div>
    </footer>
  );
}
