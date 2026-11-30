import { AlertTriangle, Ban, CheckCircle2, Clock, Flag, Hourglass, ShieldOff, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export type BookingStatus = "pending" | "approved" | "rejected" | "cancelled" | "revoked" | "expired" | "completed";

const STATUS = {
  approved: { label: "Approved", icon: CheckCircle2, cls: "text-approved bg-approved/10" },
  pending: { label: "Pending", icon: Hourglass, cls: "text-pending bg-pending/10" },
  rejected: { label: "Rejected", icon: XCircle, cls: "text-rejected bg-rejected/10" },
  cancelled: { label: "Cancelled", icon: Ban, cls: "text-cancelled bg-cancelled/10 line-through" },
  revoked: { label: "Revoked", icon: ShieldOff, cls: "text-revoked bg-revoked/10" },
  expired: { label: "Expired", icon: Clock, cls: "text-expired bg-expired/10" },
  completed: { label: "Completed", icon: Flag, cls: "text-completed bg-completed/10" },
} as const;

export function StatusPill({ status, className }: { status: BookingStatus; className?: string }) {
  const s = STATUS[status];
  const Icon = s.icon;
  return (
    <span className={cn("inline-flex h-[22px] items-center gap-1 rounded-[11px] px-2 text-xs font-medium", s.cls, className)}>
      <Icon className="size-3.5" aria-hidden />
      {s.label}
    </span>
  );
}

export function ConflictTag({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-conflict">
      <AlertTriangle className="size-3.5" aria-hidden />
      {children}
    </span>
  );
}
