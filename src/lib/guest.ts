/** Small pure helpers for the guest (QR) page and the staff table page. */
export const GUEST_STATUS: Record<string, string> = { NOT_ATTENDED: "Received", ATTENDING: "Being prepared", READY: "Ready — on its way", SERVED: "Served", CANCELLED: "Cancelled" };
export const isOpenStatus = (s: string) => s === "NOT_ATTENDED" || s === "ATTENDING" || s === "READY";
/** Open orders first (oldest first = the one waiting longest), then the finished ones (newest first). */
export function splitOrders<T extends { status: string; createdAt: string }>(orders: T[]): { open: T[]; done: T[] } {
  const t = (o: T) => new Date(o.createdAt).getTime();
  return { open: orders.filter((o) => isOpenStatus(o.status)).sort((a, b) => t(a) - t(b)), done: orders.filter((o) => !isOpenStatus(o.status)).sort((a, b) => t(b) - t(a)) };
}
/** Midnight at the start of the local day, as an ISO string (the staff page lists "today"). */
export const startOfDayISO = (now = new Date()) => { const d = new Date(now); d.setHours(0, 0, 0, 0); return d.toISOString(); };
/** A QR link must carry a token of the shape the server accepts, otherwise show "invalid code" without asking the server. */
export const looksLikeToken = (k: string | null | undefined) => !!k && /^[A-Za-z0-9_-]{16,64}$/.test(k);
