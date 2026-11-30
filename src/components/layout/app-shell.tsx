import { Sidebar } from "./sidebar";
import { MobileNav } from "./mobile-nav";
import { ThemeToggle } from "./theme-toggle";
import type { NavSection } from "./nav";

/** Full-viewport app frame: sidebar, 56px top bar, fluid content capped at 1440px. */
export function AppShell({
  sections,
  home,
  topbarEnd,
  children,
}: {
  sections: NavSection[];
  home: string;
  topbarEnd?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh">
      <Sidebar sections={sections} home={home} />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-40 flex h-14 items-center gap-2 border-b border-hairline bg-bg/95 px-4 lg:px-8">
          <MobileNav sections={sections} home={home} />
          <div className="ml-auto flex items-center gap-1">
            {topbarEnd}
            <ThemeToggle />
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-8 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
