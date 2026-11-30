import Link from "next/link";
import { DoorClosed } from "lucide-react";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 text-base font-semibold leading-4 text-fg">
      <DoorClosed className="size-4" strokeWidth={1.75} aria-hidden />
      RoomVault
    </Link>
  );
}
