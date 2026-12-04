import type { BoardRow, Order } from "./types";
/** Tables with their open-order counts, worked out from the kitchen feed (so the badge always matches the list under it). Only tables with open orders, plus the rest at the end. */
export function boardOf(tables: { id: string; name: string; zone?: string | null; seats?: number | null; sortOrder?: number; isActive?: boolean }[], orders: Pick<Order, "tableId" | "status" | "createdAt">[]): BoardRow[] {
  const rows: BoardRow[] = tables.filter((t) => t.isActive !== false).sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || a.name.localeCompare(b.name, undefined, { numeric: true })).map((t) => ({ id: t.id, name: t.name, zone: t.zone ?? null, seats: t.seats ?? null, active: 0, notAttended: 0, attending: 0, ready: 0, oldestAt: null }));
  const by = new Map(rows.map((r) => [r.id, r]));
  for (const o of orders) { const r = by.get(o.tableId); if (!r) continue; r.active++; if (o.status === "NOT_ATTENDED") r.notAttended++; else if (o.status === "ATTENDING") r.attending++; else if (o.status === "READY") r.ready++; if (!r.oldestAt || o.createdAt < r.oldestAt) r.oldestAt = o.createdAt; }
  return rows.sort((a, b) => Number(b.active > 0) - Number(a.active > 0)); // stable: busy tables first, order otherwise kept
}
