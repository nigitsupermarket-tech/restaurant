"use client";
import { WindowButtons } from "./TopMenu";
import { Credit } from "./Credit";
import { NotificationBell } from "./NotificationBell";
import { GuideRoot, HelpButton } from "./Guide";
import { ReactNode, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Home, LayoutDashboard, Grid3x3, Users, UtensilsCrossed, Boxes, ClipboardList, BarChart3, Settings, LayoutGrid, ChefHat, LogOut, Menu, X, ChevronDown, History, FileCheck2, ClipboardCheck, BookOpen, Truck, PieChart, Wine } from "lucide-react";
import { useAuth } from "@/store/auth";
import { ROLE_LABEL, landingFor } from "@/lib/menu";
import { useMenu } from "@/lib/useMenu";
import { LogoMark } from "@/components/Logo";
import { cx } from "@/components/ui";
import type { Policy } from "@/lib/types";

type Item = { href: string; label: string; Icon: typeof Settings; show: (p: Policy) => boolean };
/** Same structure as the warehouse app: grouped sidebar, 64-wide, white, sticky; header bar with the user menu; page area max 1400px. */
const GROUPS: { title: string; items: Item[] }[] = [
  { title: "Overview", items: [{ href: "/admin/", label: "Overview", Icon: LayoutDashboard, show: () => true }] },
  { title: "Service", items: [
    { href: "/admin/orders/", label: "Orders", Icon: ClipboardList, show: (p) => p.canViewOrders },
    { href: "/admin/reports/", label: "Reports", Icon: BarChart3, show: (p) => p.canViewReports },
  ] },
  { title: "Inventory", items: [
    { href: "/admin/stock/", label: "Stock", Icon: Boxes, show: (p) => p.canViewStock },
    { href: "/admin/transfers/", label: "Warehouse transfers", Icon: Truck, show: (p) => p.canReceive || p.canViewStock },
    { href: "/admin/stock/movements/", label: "Movement history", Icon: History, show: (p) => p.canViewStock },
    { href: "/admin/stock/requests/", label: "Adjustment requests", Icon: FileCheck2, show: (p) => p.canRequestAdjustment || p.canApproveAdjustment || p.canViewStock },
    { href: "/admin/stocktakes/", label: "Stocktakes", Icon: ClipboardCheck, show: (p) => p.canStocktake || p.canViewStocktake || p.canCount },
    { href: "/admin/recipes/", label: "Recipes", Icon: BookOpen, show: (p) => p.canViewStock },
    { href: "/admin/stock-reports/", label: "Stock reports", Icon: PieChart, show: (p) => p.canViewStock && p.reportScope !== "NONE" },
  ] },
  { title: "Help", items: [
    { href: "/admin/guide/", label: "Guide", Icon: BookOpen, show: () => true },
  ] },
  { title: "Setup", items: [
    { href: "/admin/menu/", label: "Menu", Icon: UtensilsCrossed, show: (p) => p.canEditMenu },
    { href: "/admin/tables/", label: "Tables & QR codes", Icon: Grid3x3, show: (p) => p.canEditTables },
    { href: "/admin/staff/", label: "Staff", Icon: Users, show: (p) => p.canManageStaff },
    { href: "/admin/settings/", label: "Settings", Icon: Settings, show: (p) => p.canManageSettings },
  ] },
  { title: "Screens", items: [
    { href: "/floor/", label: "Tables screen", Icon: LayoutGrid, show: (p) => p.canFloor },
    { href: "/kitchen/", label: "Kitchen screen", Icon: ChefHat, show: (p) => p.canKitchen },
    { href: "/bar/", label: "Bar screen", Icon: Wine, show: (p) => p.canKitchen },
  ] },
];

const norm0 = (x: string) => x.replace(/\/$/, "");
export function AdminShell({ children }: { children: ReactNode }) {
  const { me, logout } = useAuth(); const path = usePathname() ?? ""; const router = useRouter(); const { site } = useMenu();
  const [open, setOpen] = useState(false); const [menu, setMenu] = useState(false);
  useEffect(() => { setOpen(false); }, [path]);
  if (!me) return null;
  const sub = ROLE_LABEL[me.role] ?? me.role;
  const home = landingFor(me.role, me.station); const hasHome = norm0(home) !== "/admin"; // an accountant's home IS the dashboard
  const hrefs = GROUPS.flatMap((g) => g.items.map((i) => i.href)); const norm = (x: string) => x.replace(/\/$/, "");
  const isOn = (href: string) => (href === "/admin/" ? path === "/admin/" || path === "/admin" : norm(path) === norm(href) || (norm(path).startsWith(norm(href) + "/") && !hrefs.some((h) => h !== href && norm(h).length > norm(href).length && (norm(path) === norm(h) || norm(path).startsWith(norm(h) + "/")))));

  const nav = (
    <nav aria-label="Dashboard" data-guide="nav" className="flex-1 overflow-y-auto px-3 py-4">
      {hasHome && <Link href={home} className="mb-4 flex items-center gap-3 rounded-xl bg-gray-900 px-3 py-2 text-sm font-semibold text-white hover:bg-gray-700"><Home className="h-4 w-4 shrink-0" /><span className="flex-1">Home</span></Link>}
      {GROUPS.map((g) => {
        const items = g.items.filter((i) => i.show(me.policy)); if (!items.length) return null;
        return (
          <div key={g.title} className="mb-5">
            <p className="label px-3 pb-1">{g.title}</p>
            {items.map(({ href, label, Icon }) => (
              <Link key={href} href={href} data-guide={`nav:${href.replace(/\/$/, "")}`} className={cx("flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition", isOn(href) ? "bg-brand-50 text-brand-700" : "text-gray-600 hover:bg-gray-50")}>
                <Icon className="h-4 w-4 shrink-0" /><span className="flex-1">{label}</span>
              </Link>))}
          </div>);
      })}
    </nav>
  );
  const brand = <div className="flex h-14 items-center border-b border-gray-100 px-5"><LogoMark site={site} sub={sub} size={36} /></div>;
  const publicMenu = <a href="/" className="border-t border-gray-100 px-6 py-4 text-sm text-gray-600 hover:text-brand-700">← View public menu</a>;

  return (
    <div className="min-h-screen bg-surface lg:flex">
      <aside className="no-print hidden w-64 shrink-0 flex-col border-r border-gray-100 bg-white lg:sticky lg:top-0 lg:flex lg:h-screen">{brand}{nav}{publicMenu}</aside>
      {open && (
        <div className="no-print fixed inset-0 z-40 lg:hidden" onClick={() => setOpen(false)}>
          <div className="absolute inset-0 bg-ink/40" />
          <aside className="relative flex h-full w-72 flex-col bg-card" onClick={(e) => e.stopPropagation()}>{brand}{nav}{publicMenu}</aside>
        </div>)}
      <div className="min-w-0 flex-1">
        <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between border-b border-gray-100 bg-white px-4 lg:px-6">
          <button className="rounded-lg p-2 text-gray-600 hover:bg-gray-100 lg:hidden" onClick={() => setOpen(!open)} aria-label="Menu">{open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}</button>
          <div className="hidden lg:block" />
          <div className="flex items-center gap-1">
          {hasHome && <Link href={home} className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-semibold text-gray-700 hover:bg-gray-100"><Home className="h-5 w-5" /><span className="hidden sm:inline">Home</span></Link>}
          {me.policy.canAdmin !== false && <span data-guide="bell" className="inline-flex"><NotificationBell /></span>}
          <WindowButtons />
          <HelpButton />
          <div className="relative" data-guide="usermenu">
            <button onClick={() => setMenu(!menu)} className="flex items-center gap-2 rounded-xl px-2 py-1.5 hover:bg-gray-100" aria-haspopup="menu" aria-expanded={menu}>
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-700">{me.name.charAt(0).toUpperCase()}</span>
              <span className="hidden text-left leading-tight sm:block"><span className="block text-sm font-medium text-gray-900">{me.name.split(" ")[0]}</span><span className="block text-[11px] text-gray-500">{sub}</span></span>
              <ChevronDown className="hidden h-4 w-4 text-gray-400 sm:block" />
            </button>
            {menu && (<>
              <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} />
              <div role="menu" className="absolute right-0 z-20 mt-2 w-52 rounded-xl border border-gray-100 bg-white py-1 shadow-lg">
                <div className="border-b border-gray-100 px-4 py-2"><p className="truncate text-sm font-semibold text-gray-900">{me.name}</p><p className="text-xs text-gray-500">{sub}</p></div>
                <Link href="/admin/guide/" onClick={() => setMenu(false)} className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">Guide</Link>
                <a href="/" className="block px-4 py-2 text-sm text-gray-700 hover:bg-gray-50">View public menu</a>
                <button onClick={async () => { setMenu(false); await logout(); router.replace("/login/"); }} className="flex w-full items-center gap-2 px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50"><LogOut className="h-4 w-4" />Sign out</button>
              </div>
            </>)}
          </div>
          </div>
        </header>
        <main data-guide="page-content" className="mx-auto max-w-[1400px] px-4 py-6 sm:px-8">{children}<Credit className="text-ink-variant" /></main>
        <GuideRoot />
      </div>
    </div>
  );
}
