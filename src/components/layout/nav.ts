import {
  BarChart3,
  Building2,
  CalendarDays,
  ClipboardList,
  DoorOpen,
  FlaskConical,
  Home,
  Inbox,
  ScrollText,
  Settings,
  ShieldAlert,
  SlidersHorizontal,
  Users,
  UsersRound,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };
export type NavSection = { label?: string; items: NavItem[] };

export const USER_NAV: NavSection[] = [
  {
    items: [
      { href: "/dashboard", label: "Dashboard", icon: Home },
      { href: "/rooms", label: "Find a room", icon: DoorOpen },
      { href: "/bookings", label: "My bookings", icon: CalendarDays },
      { href: "/notifications", label: "Notifications", icon: Inbox },
    ],
  },
  { label: "Account", items: [{ href: "/settings/profile", label: "Settings", icon: Settings }] },
];

export function staffNav(isSuper: boolean): NavSection[] {
  const sections: NavSection[] = [
    {
      items: [
        { href: "/admin", label: "Overview", icon: Home },
        { href: "/admin/requests", label: "Requests", icon: ClipboardList },
        { href: "/admin/bookings", label: "Calendar", icon: CalendarDays },
        { href: "/admin/rooms", label: "Rooms", icon: Building2 },
        { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
        { href: "/admin/audit", label: "Audit log", icon: ScrollText },
      ],
    },
  ];
  if (isSuper) {
    sections.push({
      label: "System",
      items: [
        { href: "/admin/users", label: "Users", icon: Users },
        { href: "/admin/clubs", label: "Clubs", icon: UsersRound },
        { href: "/admin/security", label: "Security", icon: ShieldAlert },
        { href: "/admin/settings", label: "Booking policy", icon: SlidersHorizontal },
        { href: "/admin/race-lab", label: "Race Lab", icon: FlaskConical },
      ],
    });
  }
  return sections;
}
