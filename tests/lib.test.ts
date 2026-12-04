import assert from "node:assert/strict";
import { sectionsOf, visibleItems, price, label, blurb, addToCart, setQty, cartTotal, cartCount, landingFor, actionsFor, hasNewTickets, minutesSince, nairaText } from "../src/lib/menu";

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
console.log("restaurant lib: all tests passed");
