import Link from "next/link";
import { Logo } from "@/components/layout/logo";

// Same page for real 404s and for staff routes a visitor may not see.
export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 text-center">
      <Logo />
      <div>
        <h1 className="text-[28px] font-medium leading-8">Page not found</h1>
        <p className="mt-2 text-sm text-fg-2">The page you asked for does not exist</p>
      </div>
      <Link href="/" className="text-sm text-accent underline-offset-4 hover:underline">
        Go to the home page
      </Link>
    </div>
  );
}
