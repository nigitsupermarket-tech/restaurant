import assert from "node:assert/strict";
import { stationOf, onlyStation, stationCounts, sentTo, wantsAutoPrint, AUTO_PRINT_WINDOW_MS } from "../src/lib/stations";
import { ticketHtml, esc } from "../src/lib/printTicket";
import { GUIDES, guideFor, guidesFor, stepsFor, welcome, markSeen, readSeen, shouldAutoStart, isMuted, setMuted } from "../src/lib/guide/content";
import { sectionsOf, visibleItems, price, label, blurb, addToCart, setQty, cartTotal, cartCount, landingFor, actionsFor, statusLabel, hasNewTickets, minutesSince, nairaText } from "../src/lib/menu";

const cats: any[] = [
  { id: "food", name: "Food", nameIt: "Cibo", parentId: null, sortOrder: 2 }, { id: "drinks", name: "Drinks", nameIt: null, parentId: null, sortOrder: 1 },
  { id: "pizza", name: "Pizza", nameIt: "Pizze", parentId: "food", sortOrder: 1 }, { id: "pasta", name: "Pasta", nameIt: null, parentId: "food", sortOrder: 2 }, { id: "soft", name: "Soft", nameIt: null, parentId: "drinks" },
];
const items: any[] = [
  { id: "1", name: "Margherita", nameIt: "Margherita", description: "Tomato, mozzarella", descriptionIt: "Pomodoro, mozzarella", price: 5000, categoryId: "pizza" },
  { id: "2", name: "Carbonara", nameIt: null, description: "Egg and guanciale", descriptionIt: null, price: 6500.5, categoryId: "pasta" },
  { id: "3", name: "Cola", nameIt: null, description: null, descriptionIt: null, price: 1000, categoryId: "soft" },
  { id: "4", name: "House special", nameIt: null, description: "", descriptionIt: null, price: 1, categoryId: "food" },
];
const S = sectionsOf(cats); assert.deepEqual(S.map((s) => s.section.id), ["drinks", "food"], "sections in order"); assert.deepEqual(S[1].groups.map((g) => g.id), ["pizza", "pasta"]);
assert.deepEqual(visibleItems(items, cats, { sectionId: "food" }).map((i) => i.id).sort(), ["1", "2", "4"], "a section shows its groups and its own items");
assert.deepEqual(visibleItems(items, cats, { sectionId: "food", groupId: "pizza" }).map((i) => i.id), ["1"]);
assert.deepEqual(visibleItems(items, cats, { sectionId: "drinks", q: "pomodoro" }).map((i) => i.id), ["1"], "search ignores the chosen section and finds Italian text");
assert.deepEqual(visibleItems(items, cats, { q: "CARBONARA" }).map((i) => i.id), ["2"]); assert.deepEqual(visibleItems(items, cats, { q: "crème" }), []);
assert.equal(label(cats[0], "it"), "Cibo"); assert.equal(label(cats[1], "it"), "Drinks", "no Italian name: fall back"); assert.equal(label(cats[0], "en"), "Food");
assert.equal(blurb(items[0], "it"), "Pomodoro, mozzarella"); assert.equal(blurb(items[1], "it"), "Egg and guanciale"); assert.equal(blurb(items[2], "en"), "");
assert.equal(price(42000), "₦42,000"); assert.equal(price(6500.5), "₦6,500.50"); assert.equal(price(5, "€"), "€5"); assert.equal(price(NaN), "—");
assert.equal(nairaText(1250.5), "₦1,250.50"); assert.equal(nairaText(2000), "₦2,000");

let c = addToCart([], items[0] as any); c = addToCart(c, items[0] as any); c = addToCart(c, items[1] as any, 3);
assert.deepEqual(c.map((l) => [l.itemId, l.qty]), [["1", 2], ["2", 3]]); assert.equal(cartTotal(c), 29501.5); assert.equal(cartCount(c), 5);
assert.equal(addToCart([{ itemId: "1", name: "x", price: 1, qty: 99 }], items[0] as any)[0].qty, 99, "capped at 99");
assert.deepEqual(setQty(c, 0, 0).map((l) => l.itemId), ["2"]); assert.equal(setQty(c, 1, 7)[1].qty, 7);

assert.equal(landingFor("WAITER"), "/floor/"); assert.equal(landingFor("KITCHEN"), "/kitchen/"); assert.equal(landingFor("ACCOUNTANT"), "/admin/");
assert.equal(landingFor("MANAGER"), "/home/"); assert.equal(landingFor("ADMIN"), "/home/"); assert.equal(landingFor("CUSTOMER"), "/login/");
const to = (r: string, s: string) => actionsFor(r, s).map((a) => a.to);
assert.deepEqual(to("KITCHEN", "NOT_ATTENDED"), ["ATTENDING", "READY", "CANCELLED"]); assert.deepEqual(to("KITCHEN", "READY"), ["SERVED", "ATTENDING"]);
assert.deepEqual(to("WAITER", "READY"), ["SERVED"]); assert.deepEqual(to("WAITER", "NOT_ATTENDED"), []); assert.deepEqual(to("ACCOUNTANT", "READY"), []); assert.deepEqual(to("KITCHEN", "SERVED"), []);

assert.equal(hasNewTickets(null, [{ id: "a" }]), false, "first load is silent"); assert.equal(hasNewTickets(new Set(["a"]), [{ id: "a" }]), false);
assert.equal(hasNewTickets(new Set(["a"]), [{ id: "a" }, { id: "b" }]), true); assert.equal(hasNewTickets(new Set(["a", "b"]), [{ id: "b" }]), false, "a ticket leaving is not new");
assert.equal(minutesSince(new Date(Date.now() - 125_000).toISOString()), 2); assert.equal(minutesSince(null), 0);

import { customerUrl, staffUrl } from "../src/lib/qr";
import { GUEST_STATUS, isOpenStatus, splitOrders, looksLikeToken, startOfDayISO } from "../src/lib/guest";
assert.equal(customerUrl("https://littlesicily.nigittriple.com/", "abc_DEF-123456789"), "https://littlesicily.nigittriple.com/t/?k=abc_DEF-123456789", "trailing slash removed");
assert.equal(staffUrl("https://x.test", "64b000000000000000000001"), "https://x.test/table-orders/?id=64b000000000000000000001");
assert.ok(looksLikeToken("abcdefghijklmnop") && !looksLikeToken("short") && !looksLikeToken("has space has space!") && !looksLikeToken(null) && !looksLikeToken("a".repeat(65)));
assert.deepEqual(["NOT_ATTENDED", "ATTENDING", "READY"].map(isOpenStatus), [true, true, true]); assert.deepEqual(["SERVED", "CANCELLED"].map(isOpenStatus), [false, false]);
assert.ok(Object.keys(GUEST_STATUS).length === 5 && GUEST_STATUS.NOT_ATTENDED === "Received");
const sp = splitOrders([{ id: 1, status: "SERVED", createdAt: "2026-12-04T10:00:00Z" }, { id: 2, status: "READY", createdAt: "2026-12-04T12:00:00Z" }, { id: 3, status: "NOT_ATTENDED", createdAt: "2026-12-04T11:00:00Z" }, { id: 4, status: "CANCELLED", createdAt: "2026-12-04T13:00:00Z" }]);
assert.deepEqual(sp.open.map((o) => o.id), [3, 2], "open: longest waiting first"); assert.deepEqual(sp.done.map((o) => o.id), [4, 1], "finished: newest first");
const sod = new Date(startOfDayISO(new Date(2026, 11, 4, 15, 30))); assert.equal(sod.getHours(), 0); assert.equal(sod.getDate(), 4);

import { makeCache, isFresh } from "../src/lib/cache";
{
  const mem = new Map<string, string>(); let clock = 1_000_000;
  const store: any = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k), key: (i: number) => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
  const a = makeCache(store, "u1", () => clock), b = makeCache(store, "u2", () => clock);
  a.set("tables", [1, 2]); b.set("tables", [9]);
  assert.deepEqual(a.get("tables", 60_000), [1, 2]); assert.deepEqual(b.get("tables", 60_000), [9], "each user has their own copy");
  clock += 61_000; assert.equal(a.get("tables", 60_000), undefined, "too old for the TTL"); assert.deepEqual(a.getStale("tables"), [1, 2], "but still shown instantly while it refreshes");
  a.set("menu", 1); mem.set("rs_me", "keep"); a.bustAll(); assert.equal(a.getStale("tables"), undefined); assert.equal(a.getStale("menu"), undefined); assert.deepEqual(b.getStale("tables"), [9], "busting one user leaves others"); assert.equal(mem.get("rs_me"), "keep", "unrelated keys untouched");
  const broken: any = { ...store, setItem: () => { throw new Error("quota"); } }; assert.doesNotThrow(() => makeCache(broken, "u1").set("x", 1), "a full storage never breaks the app");
  assert.ok(isFresh(1000, 5000, 3000) && !isFresh(1000, 5000, 6000) && !isFresh(5000, 5000, 1000), "fresh: young, and not from the future");
}
// ── bar and kitchen ──
{
  assert.equal(stationOf({}), "KITCHEN", "old tickets are the kitchen's"); assert.equal(stationOf({ station: "BAR" }), "BAR"); assert.equal(stationOf({ station: "junk" }), "KITCHEN");
  const t: any[] = [{ id: "1", station: "BAR" }, { id: "2", station: "KITCHEN" }, { id: "3" }, { id: "4", station: "BAR" }];
  assert.deepEqual(onlyStation(t, "BAR").map((x) => x.id), ["1", "4"]); assert.deepEqual(onlyStation(t, "KITCHEN").map((x) => x.id), ["2", "3"]); assert.deepEqual(stationCounts(t), { KITCHEN: 2, BAR: 2 });
  assert.equal(sentTo([{ station: "BAR" }, { station: "KITCHEN" }]), "Kitchen and Bar"); assert.equal(sentTo([{ station: "BAR" }]), "Bar"); assert.equal(sentTo([{ station: "KITCHEN" }, { station: "KITCHEN" }]), "Kitchen"); assert.equal(sentTo([]), "Kitchen");
  assert.equal(landingFor("KITCHEN", "BAR"), "/bar/"); assert.equal(landingFor("KITCHEN", null), "/kitchen/"); assert.equal(landingFor("KITCHEN", "KITCHEN"), "/kitchen/"); assert.equal(landingFor("WAITER", "BAR"), "/floor/", "only a kitchen account is placed by station");
  const now = Date.parse("2026-12-07T10:00:00Z"); const fresh = new Date(now - 60_000).toISOString();
  const tk = (x: any = {}) => ({ station: "BAR", printedAt: null, status: "NOT_ATTENDED", createdAt: fresh, ...x });
  assert.equal(wantsAutoPrint(tk(), now), true); assert.equal(wantsAutoPrint(tk({ station: null }), now), false, "old ticket"); assert.equal(wantsAutoPrint(tk({ printedAt: fresh }), now), false);
  assert.equal(wantsAutoPrint(tk({ status: "SERVED" }), now), false); assert.equal(wantsAutoPrint(tk({ createdAt: new Date(now - AUTO_PRINT_WINDOW_MS - 1).toISOString() }), now), false);

  // the slip
  const order: any = { number: "RO-261207-AB12", tableName: "Table 4", waiterName: "Wendy <b>", createdAt: "2026-12-07T09:15:00Z", station: "BAR", customerName: "Ada & Bola", note: "Birthday <3", total: 6500,
    items: [{ itemId: "1", name: "Cola", qty: 3, price: 1000, note: "no ice" }, { itemId: "2", name: "Beer \"Star\"", qty: 1, price: 3500 }] };
  const h = ticketHtml(order, { restaurant: "Little Sicily", showPrices: true, sym: "₦", now: new Date("2026-12-07T09:16:00Z") });
  assert.ok(h.includes(">Bar<") && !h.includes(">Kitchen<"), "the station is the big word on the slip"); assert.ok(h.includes("RO-261207-AB12") && h.includes("Table 4") && h.includes("Little Sicily"));
  assert.ok(h.includes("3&times;") && h.includes("Cola") && h.includes("&raquo; no ice") && h.includes("NOTE: Birthday &lt;3"));
  assert.ok(h.includes("Wendy &lt;b&gt;") && h.includes("Ada &amp; Bola") && !h.includes("<b>"), "anything typed by a person is escaped"); assert.ok(h.includes("Beer &quot;Star&quot;"));
  assert.ok(h.includes("₦6,500") && h.includes("₦3,000") && h.includes("TOTAL"), "prices and total when asked");
  const np = ticketHtml(order, { showPrices: false }); assert.ok(!np.includes("TOTAL") && !np.includes("₦"), "no prices when switched off");
  assert.ok(!h.includes("REPRINT") && ticketHtml(order, { reprint: true, copy: 2 }).includes("REPRINT #2"));
  assert.ok(ticketHtml({ ...order, station: undefined }, {}).includes(">Kitchen<"), "an old ticket prints as the kitchen's");
  assert.ok(ticketHtml({ ...order, source: "GUEST" }, {}).includes("Guest (QR code)")); assert.ok(h.includes("@page { size: 80mm auto"), "till-roll width");
  assert.equal(esc(`<a href="x">'&`), "&lt;a href=&quot;x&quot;&gt;&#39;&amp;"); assert.ok(ticketHtml({ ...order, items: [] }, {}).includes("(no items)"));
}

// ── in-app tour: role-sensitive, no broken text, remembered progress ──
const RP = (o: Record<string, any>) => ({ canViewOrders: true, canViewStock: true, reportScope: "FULL", ...o });
const R: Record<string, any> = {
  ADMIN: { role: "ADMIN", policy: RP({ canViewReports: true, canManageSettings: true, canEditStock: true, canRecordUsage: true, canApproveAdjustment: true, canManageRecipes: true, canStocktake: true, canCount: true, canReceive: true }) },
  MANAGER: { role: "MANAGER", policy: RP({ canViewReports: true, canEditStock: true, canRecordUsage: true, canRequestAdjustment: true, canManageRecipes: true, canStocktake: true, canCount: true, canReceive: true }) },
  ACCOUNTANT: { role: "ACCOUNTANT", policy: RP({ canViewReports: true, canViewStocktake: true }) },
  KITCHEN: { role: "KITCHEN", policy: RP({ canViewOrders: false, canRecordUsage: true, canRequestAdjustment: true, canCount: true, canReceive: true, reportScope: "LIMITED" }) },
  WAITER: { role: "WAITER", policy: { canViewOrders: true, canViewStock: false, reportScope: "NONE" } },
};
const gids = new Set<string>(); for (const g of GUIDES) for (const st of g.steps) { assert.ok(!gids.has(st.id), `duplicate step id ${st.id}`); gids.add(st.id); }
for (const [n, cx] of Object.entries(R)) for (const g of guidesFor(cx)) { assert.ok(stepsFor(g, cx).length > 0, `${n}: ${g.route} has no steps`); for (const st of stepsFor(g, cx)) { assert.ok(st.title.trim().length > 2 && st.body.trim().length > 10, `${n}: ${g.route}/${st.id} empty`); assert.ok(!/undefined|\[object|NaN/.test(st.title + st.body), `${n}: ${g.route}/${st.id} broken text`); } }
const blocks = (r: string) => stepsFor(guideFor("/admin", R[r])!, R[r]).map((x) => x.target).filter((t) => t?.startsWith("block:"));
assert.ok(blocks("ADMIN").includes("block:approvals") && blocks("ADMIN").includes("block:patterns"));
assert.ok(!blocks("MANAGER").includes("block:approvals"), "only the owner has approvals"); assert.ok(blocks("MANAGER").includes("block:sales"));
assert.deepEqual(blocks("WAITER"), ["block:mine", "block:open"], "a waiter sees only their own work");
assert.ok(blocks("KITCHEN").includes("block:incoming") && !blocks("KITCHEN").includes("block:sales") && !blocks("KITCHEN").includes("block:losses"), "kitchen: no money blocks");
assert.ok(!stepsFor(guideFor("/admin", R.KITCHEN)!, R.KITCHEN).some((x) => /worth/.test(x.body)), "kitchen is not told about stock value");
assert.equal(guideFor("/admin/menu", R.ADMIN), null, "no overview tour on other pages"); assert.equal(guideFor("/admin/stock/movements/", R.ADMIN)?.route, "/admin/stock", "falls back to the parent page, trailing slash ignored");
assert.equal(guideFor("/admin/settings", R.MANAGER), null); assert.ok(guideFor("/admin/settings/", R.ADMIN)); assert.equal(guideFor("/admin/stock", R.WAITER), null);
const fix = stepsFor(guideFor("/admin/stock", R.ADMIN)!, R.ADMIN).map((x) => x.body).join(" "), fixM = stepsFor(guideFor("/admin/stock", R.MANAGER)!, R.MANAGER).map((x) => x.body).join(" ");
assert.match(fix, /approve it from the bell/); assert.match(fixM, /Ask for a correction/);
const mem: Record<string, string> = {}; const store = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; } };
const og = guideFor("/admin", R.ADMIN)!; assert.ok(shouldAutoStart(readSeen(store, "u1"), og, false)); markSeen(store, "u1", og);
assert.ok(!shouldAutoStart(readSeen(store, "u1"), og, false), "seen once, not again"); assert.ok(shouldAutoStart(readSeen(store, "u1"), { ...og, version: og.version + 1 }, false), "a new version shows again");
assert.ok(!shouldAutoStart({}, og, true), "muted"); setMuted(store, "u1", true); assert.ok(isMuted(store, "u1")); assert.ok(!isMuted(store, "u2")); assert.equal(welcome().route, "/welcome");

// ── tablet app, Home button, logo ──
import { logoFor, LOGO_BLACK, LOGO_WHITE } from "../src/lib/brand";
import { tabletAllows, tabletPathOk, APP_MODE } from "../src/lib/appMode";
assert.equal(APP_MODE, "web", "the plain test build is the website");
assert.equal(landingFor("WAITER", null, true), "/floor/", "the tablet app always opens on the tables"); assert.equal(landingFor("ADMIN", null, true), "/floor/"); assert.equal(landingFor("MANAGER", null, true), "/floor/");
assert.equal(landingFor("ADMIN"), "/home/"); assert.equal(landingFor("WAITER"), "/floor/"); assert.equal(landingFor("KITCHEN", "BAR"), "/bar/"); assert.equal(landingFor("ACCOUNTANT"), "/admin/", "web behaviour is unchanged");
assert.equal(tabletAllows("WAITER"), true); assert.equal(tabletAllows("ADMIN"), true); assert.equal(tabletAllows("KITCHEN"), false); assert.equal(tabletAllows("ACCOUNTANT"), false);
for (const ok of ["/floor/", "/floor", "/floor/table/", "/login/"]) assert.equal(tabletPathOk(ok), true, ok);
for (const bad of ["/admin/", "/admin/settings/", "/kitchen/", "/bar/", "/home/", "/t/", "/floor-x/", "/table-orders/"]) assert.equal(tabletPathOk(bad), false, bad);
assert.equal(logoFor({ logo: null }, true), LOGO_WHITE, "white logo on dark screens"); assert.equal(logoFor({ logo: null }, false), LOGO_BLACK, "black logo on light screens");
assert.equal(logoFor({ logo: "https://cdn.x/y.png" }, true), "https://cdn.x/y.png", "a logo uploaded in Settings still wins"); assert.equal(logoFor({ logo: "javascript:alert(1)" }, false), LOGO_BLACK, "only real web addresses are used");
assert.ok(ticketHtml({ number: "RO-1", tableName: "T1", items: [], total: 0, createdAt: new Date().toISOString(), waiterName: "W", station: "BAR" }, {}).includes("Developed by www.calstins.com"), "the browser slip carries the credit line too");
console.log("restaurant lib: all tests passed");

// ── bar tickets: drinks are not prepared, they go waiting -> ready to serve -> served ──
{
  const bar = (r: string, st: string) => actionsFor(r, st, "BAR").map((a) => a.to);
  assert.deepEqual(bar("KITCHEN", "NOT_ATTENDED"), ["READY", "SERVED", "CANCELLED"]); assert.ok(!bar("ADMIN", "NOT_ATTENDED").includes("ATTENDING"), "no preparing step for drinks");
  assert.deepEqual(bar("KITCHEN", "READY"), ["SERVED", "NOT_ATTENDED"]); assert.deepEqual(bar("WAITER", "READY"), ["SERVED"]); assert.deepEqual(bar("WAITER", "NOT_ATTENDED"), []);
  assert.deepEqual(bar("KITCHEN", "ATTENDING"), ["READY", "SERVED", "CANCELLED"], "an old bar ticket stuck in preparing can still be finished");
  assert.deepEqual(actionsFor("KITCHEN", "NOT_ATTENDED", "KITCHEN").map((a) => a.to), ["ATTENDING", "READY", "CANCELLED"], "the kitchen keeps its preparing step");
  assert.equal(statusLabel("READY", "BAR"), "Ready to serve"); assert.equal(statusLabel("NOT_ATTENDED", "BAR"), "Waiting"); assert.equal(statusLabel("ATTENDING", "BAR"), "Waiting"); assert.equal(statusLabel("READY", "KITCHEN"), "Ready"); assert.equal(statusLabel("ATTENDING"), "Being prepared"); assert.equal(statusLabel("SERVED", "BAR"), "Served");
  console.log("bar statuses: ok");
}
