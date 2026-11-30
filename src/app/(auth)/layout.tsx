import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex h-14 items-center justify-between border-b border-hairline px-4 lg:px-8">
        <Logo />
        <ThemeToggle />
      </header>
      <main className="flex flex-1 justify-center px-4 py-12 lg:py-16">{children}</main>
    </div>
  );
}
