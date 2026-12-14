import {
  LayoutDashboard,
  MonitorSmartphone,
  ReceiptText,
  ChefHat,
  Armchair,
  UtensilsCrossed,
  Users,
  CalendarClock,
  Boxes,
  UserCog,
  TicketPercent,
  Wallet,
  BarChart3,
  History,
  Settings,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "./types";

export const MGMT: Role[] = ["ADMIN", "MANAGER"];
export const ALL_ROLES: Role[] = ["ADMIN", "MANAGER", "CASHIER", "WAITER", "KITCHEN"];
export const FRONT: Role[] = ["ADMIN", "MANAGER", "CASHIER", "WAITER"];

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  roles: Role[];
  group: "Operations" | "Management" | "Insights" | "System";
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/admin/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["ADMIN", "MANAGER", "CASHIER"], group: "Operations" },
  { href: "/admin/pos", label: "POS Terminal", icon: MonitorSmartphone, roles: FRONT, group: "Operations" },
  { href: "/admin/orders", label: "Orders", icon: ReceiptText, roles: FRONT, group: "Operations" },
  { href: "/admin/kitchen", label: "Kitchen", icon: ChefHat, roles: ALL_ROLES, group: "Operations" },
  { href: "/admin/tables", label: "Tables", icon: Armchair, roles: FRONT, group: "Operations" },
  { href: "/admin/reservations", label: "Reservations", icon: CalendarClock, roles: FRONT, group: "Operations" },
  { href: "/admin/menu", label: "Menu", icon: UtensilsCrossed, roles: ["ADMIN", "MANAGER", "KITCHEN"], group: "Management" },
  { href: "/admin/customers", label: "Customers", icon: Users, roles: FRONT, group: "Management" },
  { href: "/admin/inventory", label: "Inventory", icon: Boxes, roles: ["ADMIN", "MANAGER", "KITCHEN"], group: "Management" },
  { href: "/admin/staff", label: "Staff", icon: UserCog, roles: MGMT, group: "Management" },
  { href: "/admin/discounts", label: "Discounts", icon: TicketPercent, roles: MGMT, group: "Management" },
  { href: "/admin/expenses", label: "Expenses", icon: Wallet, roles: MGMT, group: "Management" },
  { href: "/admin/reports", label: "Reports", icon: BarChart3, roles: MGMT, group: "Insights" },
  { href: "/admin/activity", label: "Activity Log", icon: History, roles: ["ADMIN"], group: "Insights" },
  { href: "/admin/settings", label: "Settings", icon: Settings, roles: ALL_ROLES, group: "System" },
];

export function canAccess(pathname: string, role?: Role | null) {
  if (!role) return false;
  const item = NAV_ITEMS.filter((n) => pathname === n.href || pathname.startsWith(n.href + "/")).sort(
    (a, b) => b.href.length - a.href.length,
  )[0];
  if (!item) return true;
  return item.roles.includes(role);
}

export function homeForRole(role?: Role | null) {
  switch (role) {
    case "KITCHEN":
      return "/admin/kitchen";
    case "CASHIER":
    case "WAITER":
      return "/admin/pos";
    default:
      return "/admin/dashboard";
  }
}

export const isMgmt = (role?: Role | null) => role === "ADMIN" || role === "MANAGER";
export const can = {
  takePayment: (r?: Role | null) => r === "ADMIN" || r === "MANAGER" || r === "CASHIER" || r === "WAITER",
  cancelOrder: (r?: Role | null) => r === "ADMIN" || r === "MANAGER" || r === "CASHIER",
  refund: (r?: Role | null) => isMgmt(r),
  createOrder: (r?: Role | null) => !!r && r !== "KITCHEN",
  manage: (r?: Role | null) => isMgmt(r),
  admin: (r?: Role | null) => r === "ADMIN",
};
