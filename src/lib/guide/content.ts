// The in-app tour: what each page is for and how this person uses it. Pure data + helpers (no React) so it can be tested.
// Text and steps are chosen by role/permissions: the owner is told they decide, a manager that the owner approves, kitchen that they never see money.
import type { Policy } from "../types";

export interface GuideCtx { role: string; policy: Partial<Policy> }
type Text = string | ((c: GuideCtx) => string);
export interface Step {
  id: string;
  /** value of a data-guide attribute on the page; missing → the step is shown centred */
  target?: string;
  title: string;
  body: Text;
  show?: (c: GuideCtx) => boolean;
}
export interface Guide {
  /** route without the trailing slash, e.g. "/admin/stock" */
  route: string; title: string; summary: string;
  /** bump to show the guide again to everyone after a real change */
  version: number;
  show?: (c: GuideCtx) => boolean;
  steps: Step[];
}
export const text = (t: Text, c: GuideCtx) => (typeof t === "function" ? t(c) : t);
const owner = (c: GuideCtx) => c.role === "ADMIN";
const is = (...r: string[]) => (c: GuideCtx) => r.includes(c.role);
const money = (c: GuideCtx) => c.role !== "KITCHEN" && c.role !== "WAITER";

export const roleLabel = (c: GuideCtx): string => ({
  ADMIN: "the owner (you decide on approvals and see everything)",
  MANAGER: "a manager (you run stock, recipes and stocktakes; the owner approves money and corrections)",
  ACCOUNTANT: "the accountant (you read the numbers; nothing is editable)",
  KITCHEN: "kitchen staff (you work the queue and record usage and wastage)",
  WAITER: "a waiter (you take orders and see your own tickets)",
} as Record<string, string>)[c.role] ?? c.role.toLowerCase();

const T = { title: "page-title", actions: "page-actions", content: "page-content" };
const B = (k: string) => `block:${k}`;

export const GUIDES: Guide[] = [
  {
    route: "/welcome", title: "Getting around", summary: "The menu, the bell, your account and where to find help.", version: 1,
    steps: [
      { id: "w1", title: "Welcome to Little Sicily", body: (c) => `You are signed in as ${roleLabel(c)}. This short tour shows the parts of the app you will use. Close it any time and open it again from the ? button.` },
      { id: "w2", target: "nav", title: "Your menu", body: (c) => `The menu only lists what your role may use${owner(c) ? "" : ", so a missing page means your role does not have it"}. Service, inventory, setup and the staff screens are grouped by job.` },
      { id: "w3", target: "bell", title: "The bell", body: (c) => owner(c) ? "The red number is how many decisions wait for you: stock corrections, refunds, orders cancelled after cooking started, and stocktakes to approve. Approve straight from the bell, or open the item to review it first." : c.role === "WAITER" ? "Waiters have no approvals to give. Your tickets are on the Tables screen." : "The bell lists what is waiting for you: deliveries to count in, stocktakes assigned to you, and the owner’s answer to your requests.", show: (c) => c.role !== "WAITER" },
      { id: "w4", target: "help", title: "Help is always here", body: "Press ? on any page for that page’s tour. The Guide page lists every tour for your role and explains the dashboard block by block." },
      { id: "w5", target: "usermenu", title: "Your account", body: "Sign out here, or open the public menu." },
    ],
  },
  {
    route: "/admin", title: "Overview", summary: "What needs attention today, block by block.", version: 1,
    steps: [
      { id: "o1", target: T.title, title: "Your day at a glance", body: (c) => owner(c) ? "Start here each day: what is waiting for your decision, how sales are doing, and what is running out." : c.role === "KITCHEN" ? "Your queue, your own stock entries and what is coming from the warehouse." : c.role === "WAITER" ? "Your own tickets and sales for the period." : "Sales, stock and how the team is doing. Numbers here are read-only; open the page named on each block to act." },
      { id: "o2", target: T.actions, title: "Choose the period", body: "Sales, losses and your own totals follow this selector: 7, 30 or 90 days. Stock and open orders always show right now." },
      { id: "o3", target: B("approvals"), title: "Waiting for your decision", body: "Each count is a queue: adjustment requests, refunds, cancellations to review and stocktakes to approve. Click a count to open that queue. Nothing here changes by itself.", show: is("ADMIN") },
      { id: "o4", target: B("sales"), title: "Sales", body: "Net sales is sales minus discounts and refunds. Dishes still in preparation are not counted until they are served. The charts show sales per day, the busy hours and your best sellers (with food-cost % where every ingredient has a cost).", show: is("ADMIN", "MANAGER", "ACCOUNTANT") },
      { id: "o5", target: B("mine"), title: "Your own work", body: (c) => c.role === "KITCHEN" ? "Usage and wastage you recorded today, and your requests still waiting for the owner. You never see other people’s money." : "The orders you took, what was served and your average ticket. You only see your own figures.", show: is("WAITER", "KITCHEN") },
      { id: "o6", target: B("operations"), title: "Kitchen speed and team", body: (c) => c.role === "KITCHEN" ? "Orders in the queue and ready to serve, with the team average and yours for time from order to ready." : "How fast orders are made, and sales per waiter with their cancellations and discounts. A long average or a waiter with many cancellations is worth a conversation.", show: is("ADMIN", "MANAGER", "KITCHEN") },
      { id: "o7", target: B("stock"), title: "Stock", body: (c) => `The bar splits your stock into in stock, running low and out; amber is at or below the “low at” level you set for the item, red is empty. Items needing attention show their photo and quantity.${money(c) ? " The value is what your stock cost; items with no cost are counted separately." : ""}`, show: is("ADMIN", "MANAGER", "ACCOUNTANT", "KITCHEN") },
      { id: "o8", target: B("losses"), title: "Wastage and losses", body: "Value lost to wastage, spoilage, expiry and damage in the period, and the share of what was used. A rising share is the early warning; flagged entries are large losses or ones without a photo.", show: is("ADMIN", "MANAGER", "ACCOUNTANT") },
      { id: "o9", target: B("transfers"), title: "Warehouse transfers", body: "Goods the warehouse has sent that you have not fully counted in, and open differences (short, damaged, wrong item). Overdue means sent several days ago and still not counted in.", show: is("ADMIN", "MANAGER", "ACCOUNTANT") },
      { id: "o10", target: B("incoming"), title: "On the way", body: "Warehouse deliveries waiting to be counted in. Stock rises only when you count the goods in, and only by what you confirm is good.", show: is("KITCHEN") },
      { id: "o11", target: B("assigned"), title: "Stocktakes for you", body: "Counts you have been asked to do. In a blind count you will not see the system quantity.", show: (c) => ["KITCHEN", "MANAGER", "ADMIN"].includes(c.role) && !!c.policy.canCount },
      { id: "o12", target: B("patterns"), title: "Worth a look", body: "Things that look off: an item used far more than usual, or the same item corrected again and again. These are prompts to check, not conclusions.", show: is("ADMIN", "MANAGER") },
      { id: "o13", target: B("open"), title: "Open orders", body: "Every order not yet closed, with its table, waiter and status. It refreshes every few seconds.", show: (c) => !!c.policy.canViewOrders },
    ],
  },
  {
    route: "/admin/orders", title: "Orders", summary: "Every order, with discounts, refunds and cancellations.", version: 1, show: (c) => !!c.policy.canViewOrders,
    steps: [
      { id: "or1", target: T.title, title: "Orders", body: "Search and filter every order. Open one to see its items, who handled it and its history." },
      { id: "or2", target: T.content, title: "Cancel, discount, refund", body: (c) => owner(c) ? "Cancelling always asks for a reason. If cooking had started the order comes to you for review; its ingredients are not put back automatically. You approve refunds and any discount above the manager limit." : "Cancelling always asks for a reason. A refund is requested on a served order and the owner approves it. Discounts are allowed up to the limit in Settings, and nobody approves their own request." },
    ],
  },
  {
    route: "/admin/stock", title: "Stock", summary: "Your own stock, with photos, levels and entries.", version: 1, show: (c) => !!c.policy.canViewStock,
    steps: [
      { id: "s1", target: T.title, title: "Your stock", body: "The restaurant’s own stock. It is separate from the warehouse; a delivery links the two only through the count you confirm." },
      { id: "s2", target: T.actions, title: "Add and import", body: "Add an item with a photo, its unit and the “low at” level that turns it amber on the dashboard.", show: (c) => !!c.policy.canEditStock },
      { id: "s3", target: T.content, title: "Record what happened", body: (c) => c.policy.canRecordUsage ? "Use the minus icon for usage outside a recipe and the bin icon for wastage. Wastage needs a reason, and large losses need a photo. Pressing twice never records twice." : "You can see quantities and levels here. Entries are made by kitchen staff and managers." },
      { id: "s4", target: T.content, title: "Fixing a wrong quantity", body: (c) => owner(c) ? "Nobody edits a quantity directly. Staff ask for a correction and you approve it from the bell. You can also correct directly with the scale icon; those corrections are shown on your dashboard so they stay visible." : c.policy.canRequestAdjustment ? "Use “Ask for a correction” with a reason of at least 10 characters. The owner is notified and decides, so the history always adds up." : "Quantities are corrected by request to the owner, never edited directly." },
    ],
  },
  {
    route: "/admin/stock/requests", title: "Adjustment requests", summary: "Corrections waiting for, or answered by, the owner.", version: 1,
    steps: [
      { id: "ar1", target: T.content, title: "Corrections", body: (c) => owner(c) ? "Approve or reject each request with a note. You cannot approve your own. The bell shows the same list." : "Your requests and the owner’s answers. An approved correction changes the quantity; a rejected one never does." },
    ],
  },
  {
    route: "/admin/transfers", title: "Warehouse transfers", summary: "Count in what the warehouse sent, and follow differences.", version: 1, show: (c) => !!c.policy.canReceive || !!c.policy.canViewStock,
    steps: [
      { id: "t1", target: T.title, title: "Deliveries from the warehouse", body: "Each invoice the warehouse dispatches appears here until you have counted it in." },
      { id: "t2", target: T.content, title: "Count in what arrived", body: (c) => c.policy.canReceive ? "Enter what arrived as good, damaged or wrong item. Anything short or extra becomes a difference with your reason and photo. Your stock rises by the good quantity only, and you can count in parts as boxes arrive." : "You can follow deliveries here. Counting in is done by the owner, manager or kitchen." },
      { id: "t3", target: T.content, title: "Differences", body: "Shortages, damage and wrong items stay open until the warehouse and the owner settle them. Nothing moves stock by itself." },
    ],
  },
  {
    route: "/admin/stocktakes", title: "Stocktakes", summary: "Count the shelves and reconcile with the books.", version: 1, show: (c) => !!(c.policy.canStocktake || c.policy.canViewStocktake || c.policy.canCount),
    steps: [
      { id: "st1", target: T.title, title: "Stocktakes", body: "A stocktake compares what is on the shelf with what the system says." },
      { id: "st2", target: T.content, title: "How it runs", body: (c) => c.policy.canStocktake ? "Start one, choose the items, who counts and whether the count is blind. Every difference needs an explanation before it is sent. Big differences need the owner’s approval; once approved the history is permanent." : "Open a count assigned to you and enter what you find. In a blind count the system quantity is hidden." },
    ],
  },
  {
    route: "/admin/recipes", title: "Recipes", summary: "What each dish takes off your stock.", version: 1, show: (c) => !!c.policy.canViewStock,
    steps: [
      { id: "r1", target: T.content, title: "How a dish uses stock", body: (c) => c.policy.canManageRecipes ? "Choose By recipe (ingredients per portion), Direct (one stock item per portion, like a bottled drink) or Not tracked. Saving a recipe makes a new version; old orders keep the one they were made with." : "Each dish is by recipe, direct or not tracked. Ingredients come off once per order, at the stage set in Settings." },
    ],
  },
  {
    route: "/admin/stock-reports", title: "Stock reports", summary: "Consumption, losses and differences.", version: 1, show: (c) => !!c.policy.canViewStock && c.policy.reportScope !== "NONE",
    steps: [
      { id: "sr1", target: T.content, title: "Reading the reports", body: (c) => money(c) ? "Switch between consumption, stocktakes, differences and unusual patterns. Values are shown wherever costs are known." : "Quantities only; kitchen reports show no money." },
    ],
  },
  {
    route: "/admin/reports", title: "Sales reports", summary: "Sales, discounts and refunds by day.", version: 1, show: (c) => !!c.policy.canViewReports,
    steps: [
      { id: "re1", target: T.content, title: "Sales reports", body: "Net sales, discounts, refunds and complimentary meals for the period you choose." },
    ],
  },
  {
    route: "/admin/settings", title: "Settings", summary: "Control limits and switches.", version: 1, show: (c) => !!c.policy.canManageSettings,
    steps: [
      { id: "se1", target: T.content, title: "Your rules", body: "Set the manager discount limit and when ingredients come off stock. Changes apply to new orders only." },
    ],
  },
];

const clean = (p: string) => (p.length > 1 ? p.replace(/\/+$/, "") : p);
/** The guide for a page: exact route, otherwise the closest parent (but never the bare "/admin" for a deeper page). */
export function guideFor(path: string, c: GuideCtx): Guide | null {
  let p = clean(path.split("?")[0]);
  while (p) {
    const g = GUIDES.find((x) => x.route === p);
    if (g) return !g.show || g.show(c) ? g : null;
    const i = p.lastIndexOf("/");
    if (i <= 0 || p === "/admin") break;
    p = p.slice(0, i);
    if (p === "/admin") break;
  }
  return null;
}
export const welcome = (): Guide => GUIDES[0];
export function stepsFor(g: Guide, c: GuideCtx): { id: string; target?: string; title: string; body: string }[] {
  return g.steps.filter((s) => !s.show || s.show(c)).map((s) => ({ id: s.id, target: s.target, title: s.title, body: text(s.body, c) }));
}
export const guidesFor = (c: GuideCtx): Guide[] => GUIDES.filter((g) => !g.show || g.show(c));

// ── remembering what a person has seen ───────────────────────────────────────
export interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void }
const keyOf = (uid: string) => `rs_guide:${uid}`;
export type Seen = Record<string, number>;
export function readSeen(s: Store, uid: string): Seen {
  try { const v = JSON.parse(s.getItem(keyOf(uid)) || "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; }
}
export function markSeen(s: Store, uid: string, g: Guide) {
  try { const seen = readSeen(s, uid); seen[g.route] = g.version; s.setItem(keyOf(uid), JSON.stringify(seen)); } catch { /* storage unavailable: the tour simply shows again */ }
}
export const shouldAutoStart = (seen: Seen, g: Guide, muted: boolean) => !muted && (seen[g.route] ?? 0) < g.version;
const MUTE = (uid: string) => `rs_guide_off:${uid}`;
export const isMuted = (s: Store, uid: string) => { try { return s.getItem(MUTE(uid)) === "1"; } catch { return false; } };
export const setMuted = (s: Store, uid: string, v: boolean) => { try { s.setItem(MUTE(uid), v ? "1" : "0"); } catch { /* ignore */ } };
