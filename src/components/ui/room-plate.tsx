import { cn } from "@/lib/utils";

/** The signature detail: a room code set like the plate beside a classroom door. Rooms only. */
export function RoomPlate({ code, size = "sm", className }: { code: string; size?: "sm" | "lg"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-plate border border-hairline-strong bg-surface font-mono font-medium text-fg tabular",
        size === "sm" ? "px-1.5 py-0.5 text-xs leading-4" : "px-2 py-1 text-base leading-6",
        className,
      )}
    >
      {code}
    </span>
  );
}
