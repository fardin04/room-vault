import { Cpu, Mic, Presentation, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function Keycap({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-plate border border-hairline-strong bg-raised px-1 font-mono text-xs text-fg-2",
        className,
      )}
    >
      {children}
    </kbd>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("rounded-control bg-raised", className)} aria-hidden />;
}

export function EmptyState({
  icon: Icon,
  text,
  action,
}: {
  icon: LucideIcon;
  text: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-hairline-strong px-6 py-12 text-center">
      <Icon className="size-6 text-fg-3" aria-hidden strokeWidth={1.5} />
      <p className="text-sm text-fg-2">{text}</p>
      {action}
    </div>
  );
}

export type RoomType = "classroom" | "lab" | "seminar_room";
const ROOM_TYPE: Record<RoomType, { label: string; icon: LucideIcon }> = {
  classroom: { label: "Classroom", icon: Presentation },
  lab: { label: "Lab", icon: Cpu },
  seminar_room: { label: "Seminar room", icon: Mic },
};

export function RoomTypeLabel({ type }: { type: RoomType }) {
  const t = ROOM_TYPE[type];
  return (
    <span className="inline-flex items-center gap-1.5 text-[13px] text-fg-2">
      <t.icon className="size-4 text-fg-3" aria-hidden strokeWidth={1.5} />
      {t.label}
    </span>
  );
}

export type Role = "student" | "club_rep" | "teacher" | "admin" | "super_admin";
const ROLE_LABEL: Record<Role, string> = {
  student: "Student",
  club_rep: "Club Rep",
  teacher: "Teacher",
  admin: "Admin",
  super_admin: "Super Admin",
};

export function RoleBadge({ role, unverified }: { role: Role; unverified?: boolean }) {
  const staff = role === "admin" || role === "super_admin";
  return (
    <span className="inline-flex items-center gap-1.5 rounded-plate border border-hairline-strong px-1.5 py-0.5 text-xs text-fg-2">
      <span className={staff ? "font-semibold text-fg" : undefined}>{ROLE_LABEL[role]}</span>
      {unverified ? (
        <span className="inline-flex items-center gap-1 text-pending">
          <span className="size-1.5 rounded-full bg-pending" aria-hidden />
          Unverified
        </span>
      ) : null}
    </span>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-[28px] font-medium leading-8">{title}</h1>
        {description ? <p className="mt-2 text-sm text-fg-2">{description}</p> : null}
      </div>
      {actions ? <div className="flex gap-2">{actions}</div> : null}
    </div>
  );
}
