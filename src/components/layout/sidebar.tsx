"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";
import type { NavSection } from "./nav";
import { NAV_ICONS } from "./icons";

export function SidebarNav({ sections, onNavigate }: { sections: NavSection[]; onNavigate?: () => void }) {
  const pathname = usePathname();
  const isActive = (href: string) =>
    pathname === href || (href !== "/admin" && href !== "/dashboard" && pathname.startsWith(`${href}/`));

  return (
    <nav aria-label="Main" className="flex flex-col">
      {sections.map((section, i) => (
        <div key={section.label ?? i} className={i > 0 ? "mt-6" : undefined}>
          {section.label ? <p className="mb-2 px-2 text-xs text-fg-3">{section.label}</p> : null}
          <ul className="flex flex-col gap-0.5">
            {section.items.map((item) => {
              const active = isActive(item.href);
              const Icon = NAV_ICONS[item.icon];
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex h-8 items-center gap-2 rounded-control px-2 text-sm transition-colors duration-150",
                      active
                        ? "bg-raised font-medium text-fg shadow-[inset_0_1px_0_rgb(255_255_255/0.06)]"
                        : "text-fg-2 hover:bg-raised/60 hover:text-fg",
                    )}
                  >
                    <Icon className="size-4 shrink-0 text-fg-3" strokeWidth={1.5} aria-hidden />
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

export function Sidebar({ sections, home }: { sections: NavSection[]; home: string }) {
  return (
    <aside className="sticky top-0 hidden h-dvh w-[248px] shrink-0 flex-col border-r border-hairline bg-bg-deep px-4 lg:flex">
      <div className="flex h-14 items-center px-2">
        <Logo href={home} />
      </div>
      <div className="mt-4 flex-1 overflow-y-auto">
        <SidebarNav sections={sections} />
      </div>
    </aside>
  );
}
