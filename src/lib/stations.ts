// Bar and kitchen helpers (pure, unit-tested). The server decides where a ticket goes; the screens only show and filter.
import type { Order, Station } from "./types";

export const STATIONS: Station[] = ["KITCHEN", "BAR"];
export const STATION_LABEL: Record<Station, string> = { KITCHEN: "Kitchen", BAR: "Bar" };
/** A ticket without a station was made before stations existed: it is the kitchen's. */
export const stationOf = (o: { station?: string | null }): Station => (o.station === "BAR" ? "BAR" : "KITCHEN");
export const onlyStation = <T extends { station?: string | null }>(orders: T[], s: Station): T[] => orders.filter((o) => stationOf(o) === s);
export const stationCounts = (orders: { station?: string | null }[]): Record<Station, number> => ({ KITCHEN: onlyStation(orders, "KITCHEN").length, BAR: onlyStation(orders, "BAR").length });
/** Where each role lands on the station screens. A kitchen account locked to the bar opens the bar. */
export const stationPath = (s: Station) => (s === "BAR" ? "/bar/" : "/kitchen/");
/** "Kitchen", "Bar" or "Kitchen and Bar": what to tell the waiter after Send. */
export function sentTo(tickets: { station?: string | null }[]): string {
  const set = [...new Set(tickets.map((t) => stationOf(t)))].sort((a, b) => STATIONS.indexOf(a) - STATIONS.indexOf(b));
  return set.map((s) => STATION_LABEL[s]).join(" and ") || STATION_LABEL.KITCHEN;
}

/** The same rule the server applies: tickets younger than this may still be printed by a screen that was off when they came in. */
export const AUTO_PRINT_WINDOW_MS = 30 * 60_000;
/** Is this ticket one the station screen should print by itself? (the server decides again when the screen asks to claim it) */
export function wantsAutoPrint(o: Pick<Order, "station" | "printedAt" | "status" | "createdAt">, now = Date.now()): boolean {
  if (o.station !== "BAR" && o.station !== "KITCHEN") return false;
  if (o.printedAt) return false;
  if (o.status === "SERVED" || o.status === "CANCELLED") return false;
  return now - new Date(o.createdAt).getTime() <= AUTO_PRINT_WINDOW_MS;
}
