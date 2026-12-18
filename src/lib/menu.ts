// Pure menu helpers (unit-tested): sections, groups, search, language, money, role landing page.
import type { Cat, Item, Lang, Line } from "./types";
import { TABLET_BUILD } from "./appMode";

export const byOrder = <T extends { sortOrder?: number; name: string }>(a: T[]) =>
  [...a].sort((x, y) => (x.sortOrder ?? 0) - (y.sortOrder ?? 0) || x.name.localeCompare(y.name));

/** Top-level sections (DRINKS / FOOD / WINES) and the groups (pills) inside each. */
export function sectionsOf(cats: Cat[]) {
  const top = byOrder(cats.filter((c) => !c.parentId));
  return top.map((s) => ({ section: s, groups: byOrder(cats.filter((c) => c.parentId === s.id)) }));
}
export const label = (x: { name: string; nameIt?: string | null }, lang: Lang) => (lang === "it" && x.nameIt?.trim()) || x.name;
export const blurb = (i: Pick<Item, "description" | "descriptionIt">, lang: Lang) => (lang === "it" && i.descriptionIt?.trim()) || i.description || "";

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
/** Items for the screen. A search looks across the WHOLE menu (both languages, name and description); otherwise the chosen section/group. */
export function visibleItems(items: Item[], cats: Cat[], sel: { sectionId?: string | null; groupId?: string | null; q?: string }): Item[] {
  const q = norm((sel.q ?? "").trim());
  let pool = items;
  if (q) pool = items.filter((i) => norm(`${i.name} ${i.nameIt ?? ""} ${i.description ?? ""} ${i.descriptionIt ?? ""}`).includes(q));
  else if (sel.groupId) pool = items.filter((i) => i.categoryId === sel.groupId);
  else if (sel.sectionId) { const ids = new Set([sel.sectionId, ...cats.filter((c) => c.parentId === sel.sectionId).map((c) => c.id)]); pool = items.filter((i) => ids.has(i.categoryId)); }
  return byOrder(pool as any) as any;
}

/** "42000,00₦": Italian-style grouping is not used, the client's menu shows plain digits, comma decimals, symbol after. */
export function price(n: number, symbol = "₦"): string {
  if (!Number.isFinite(n)) return "—";
  const whole = Math.abs(n - Math.round(n)) < 0.005;
  return `${symbol}${n.toLocaleString("en-NG", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })}`;
}
/** Readable money for the app screens (reports, tickets): 1,250.50 ₦ */
export function nairaText(n: number, symbol = "₦") {
  const whole = Math.abs(n - Math.round(n)) < 0.005;
  return `${symbol}${n.toLocaleString("en-NG", { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 })}`;
}

// ── cart (waiter taking an order) ──
export interface CartLine { itemId: string; name: string; price: number; qty: number; note?: string }
export function addToCart(cart: CartLine[], item: Pick<Item, "id" | "name" | "price">, qty = 1): CartLine[] {
  const i = cart.findIndex((l) => l.itemId === item.id && !l.note);
  if (i >= 0) return cart.map((l, k) => (k === i ? { ...l, qty: Math.min(99, l.qty + qty) } : l));
  return [...cart, { itemId: item.id, name: item.name, price: item.price, qty: Math.min(99, qty) }];
}
export function setQty(cart: CartLine[], idx: number, qty: number): CartLine[] {
  if (qty <= 0) return cart.filter((_, k) => k !== idx);
  return cart.map((l, k) => (k === idx ? { ...l, qty: Math.min(99, qty) } : l));
}
export const cartTotal = (cart: Pick<Line, "qty" | "price">[]) => Math.round(cart.reduce((a, l) => a + l.qty * l.price, 0) * 100) / 100;
export const cartCount = (cart: Pick<Line, "qty">[]) => cart.reduce((a, l) => a + l.qty, 0);

// ── roles ──
/** Where each role lands after signing in. */
export function landingFor(role: string, station?: string | null, tablet = TABLET_BUILD): string {
  if (tablet) return "/floor/"; // the tablet app only has the tables
  switch (role) {
    case "WAITER": return "/floor/";
    case "KITCHEN": return station === "BAR" ? "/bar/" : "/kitchen/"; // a kitchen account locked to the bar opens the bar
    case "ACCOUNTANT": return "/admin/";
    case "ADMIN": case "MANAGER": return "/home/";
    default: return "/login/";
  }
}
export const ROLE_LABEL: Record<string, string> = { ADMIN: "Admin", MANAGER: "Manager", ACCOUNTANT: "Accountant", WAITER: "Waiter", KITCHEN: "Kitchen" };
export const STATUS_LABEL: Record<string, string> = { NOT_ATTENDED: "Not attended", ATTENDING: "Being prepared", READY: "Ready", SERVED: "Served", CANCELLED: "Cancelled" };
/** What a status is called. A drink is not prepared like a meal, so on a BAR ticket the words are about serving. */
export const statusLabel = (status: string, station?: string | null): string =>
  station === "BAR" ? ({ NOT_ATTENDED: "Waiting", ATTENDING: "Waiting", READY: "Ready to serve" } as Record<string, string>)[status] ?? STATUS_LABEL[status] ?? status : STATUS_LABEL[status] ?? status;
type Act = { to: string; label: string; tone: "primary" | "soft" | "danger" };
/** The buttons each role sees on a ticket (the server enforces the same rules). A BAR ticket has no "preparing" step: waiting -> ready to serve -> served. */
export function actionsFor(role: string, status: string, station?: string | null): Act[] {
  const kitchen = role === "KITCHEN" || role === "MANAGER" || role === "ADMIN";
  if (station === "BAR") {
    if ((status === "NOT_ATTENDED" || status === "ATTENDING") && kitchen) return [{ to: "READY", label: "Ready to serve", tone: "primary" }, { to: "SERVED", label: "Mark served", tone: "soft" }, { to: "CANCELLED", label: "Cancel", tone: "danger" }];
    if (status === "READY") { const out: Act[] = []; if (kitchen || role === "WAITER") out.push({ to: "SERVED", label: "Mark served", tone: "primary" }); if (kitchen) out.push({ to: "NOT_ATTENDED", label: "Back to waiting", tone: "soft" }); return out; }
    return [];
  }
  if (status === "NOT_ATTENDED" && kitchen) return [{ to: "ATTENDING", label: "Start preparing", tone: "primary" }, { to: "READY", label: "Mark ready", tone: "soft" }, { to: "CANCELLED", label: "Cancel", tone: "danger" }];
  if (status === "ATTENDING" && kitchen) return [{ to: "READY", label: "Mark ready", tone: "primary" }, { to: "NOT_ATTENDED", label: "Back to not attended", tone: "soft" }, { to: "CANCELLED", label: "Cancel", tone: "danger" }];
  if (status === "READY") {
    const out: Act[] = [];
    if (kitchen || role === "WAITER") out.push({ to: "SERVED", label: "Mark served", tone: "primary" });
    if (kitchen) out.push({ to: "ATTENDING", label: "Back to preparing", tone: "soft" });
    return out;
  }
  return [];
}
/** Minutes since a timestamp, for the "waiting" badge. */
export const minutesSince = (iso: string | null, now = Date.now()) => (iso ? Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60000)) : 0);
/** Has a NEW ticket arrived since the last poll? (drives the kitchen sound) */
export function hasNewTickets(prevIds: Set<string> | null, orders: { id: string }[]): boolean {
  if (prevIds === null) return false; // first load is not "new"
  return orders.some((o) => !prevIds.has(o.id));
}
