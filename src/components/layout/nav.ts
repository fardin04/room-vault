// Plain data (serialisable): passed from server layouts to the client sidebar. Icons are named here and
// resolved to components inside the client (see icons.ts), because components cannot cross that boundary.
export type IconName =
  | "home"
  | "door"
  | "calendar"
  | "inbox"
  | "settings"
  | "clipboard"
  | "building"
  | "chart"
  | "scroll"
  | "users"
  | "clubs"
  | "shield"
  | "sliders"
  | "flask"
  | "bulb";

export type NavItem = { href: string; label: string; icon: IconName };
export type NavSection = { label?: string; items: NavItem[] };

export const USER_NAV: NavSection[] = [
  {
    items: [
      { href: "/dashboard", label: "Dashboard", icon: "home" },
      { href: "/rooms", label: "Find a room", icon: "door" },
      { href: "/bookings", label: "My bookings", icon: "calendar" },
      { href: "/notifications", label: "Notifications", icon: "inbox" },
    ],
  },
  { label: "Account", items: [{ href: "/settings/profile", label: "Settings", icon: "settings" }] },
];

export function staffNav(isSuper: boolean): NavSection[] {
  const sections: NavSection[] = [
    {
      items: [
        { href: "/admin", label: "Overview", icon: "home" },
        { href: "/admin/requests", label: "Requests", icon: "clipboard" },
        { href: "/admin/bookings", label: "Calendar", icon: "calendar" },
        { href: "/admin/rooms", label: "Rooms", icon: "building" },
        { href: "/admin/analytics", label: "Analytics", icon: "chart" },
        { href: "/admin/ai", label: "AI advisor", icon: "bulb" },
        { href: "/admin/audit", label: "Audit log", icon: "scroll" },
      ],
    },
  ];
  if (isSuper) {
    sections.push({
      label: "System",
      items: [
        { href: "/admin/users", label: "Users", icon: "users" },
        { href: "/admin/clubs", label: "Clubs", icon: "clubs" },
        { href: "/admin/security", label: "Security", icon: "shield" },
        { href: "/admin/settings", label: "Booking policy", icon: "sliders" },
        { href: "/admin/race-lab", label: "Race Lab", icon: "flask" },
      ],
    });
  }
  return sections;
}
