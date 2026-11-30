"use client";

import { useTheme } from "next-themes";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const next = resolvedTheme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={() => setTheme(next)}
      className="inline-flex size-9 items-center justify-center rounded-control text-fg-2 transition-colors duration-150 hover:bg-raised hover:text-fg"
      aria-label={`Switch to ${next} theme`}
    >
      <Sun className="size-[18px] dark:hidden" strokeWidth={1.5} aria-hidden />
      <Moon className="hidden size-[18px] dark:block" strokeWidth={1.5} aria-hidden />
    </button>
  );
}
