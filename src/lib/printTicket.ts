// The slip that prints at the kitchen or the bar when an order is sent. Built as its own small page (80 mm till-roll width) and printed
// through a hidden frame, so the screen around it never ends up on paper.
// With the browser started in "kiosk printing" mode and the slip printer as its default printer, it prints with no dialog at all.
import type { Order } from "./types";
import { STATION_LABEL, stationOf } from "./stations";

export interface PrintOpts { restaurant?: string; showPrices?: boolean; sym?: string; /** printed again by hand: marked on the slip */ reprint?: boolean; copy?: number; now?: Date }
export type PrintOrder = Pick<Order, "number" | "tableName" | "items" | "total" | "createdAt" | "waiterName"> & Partial<Pick<Order, "station" | "customerName" | "note" | "source">>;

export const esc = (s: unknown) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c] as string));
export const money = (n: number, sym: string) => `${sym}${(Math.round(n * 100) / 100).toLocaleString("en-NG", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
export const hhmm = (d: Date) => d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
export const day = (d: Date) => d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

/** The whole slip as an HTML page. Pure, so it can be tested and previewed. */
export function ticketHtml(o: PrintOrder, opts: PrintOpts = {}): string {
  const sym = opts.sym ?? "₦"; const st = stationOf(o); const when = new Date(o.createdAt); const now = opts.now ?? new Date();
  const lines = (o.items ?? []).map((l) => `<div class="line"><span class="q">${esc(l.qty)}&times;</span><span class="n">${esc(l.name)}</span>${opts.showPrices ? `<span class="p">${esc(money(l.qty * l.price, sym))}</span>` : ""}</div>${l.note ? `<div class="note">&raquo; ${esc(l.note)}</div>` : ""}`).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(o.number)}</title><style>
@page { size: 80mm auto; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: #fff; color: #000; }
body { width: 72mm; margin: 0 auto; padding: 4mm 0 8mm; font: 13px/1.35 "Courier New", ui-monospace, monospace; }
.c { text-align: center; } .rule { border-top: 2px dashed #000; margin: 6px 0; }
.shop { font-size: 12px; letter-spacing: .12em; text-transform: uppercase; }
.station { margin: 6px 0; padding: 4px 0; background: #000; color: #fff; font-size: 24px; font-weight: 700; letter-spacing: .25em; text-transform: uppercase; }
.table { font-size: 28px; font-weight: 700; margin: 2px 0; } .no { font-size: 15px; font-weight: 700; }
.meta { font-size: 12px; } .reprint { font-weight: 700; border: 2px solid #000; display: inline-block; padding: 1px 8px; margin-top: 4px; }
.line { display: flex; gap: 6px; font-size: 17px; font-weight: 700; margin-top: 5px; } .q { min-width: 32px; } .n { flex: 1; word-break: break-word; } .p { font-weight: 400; font-size: 13px; white-space: nowrap; }
.note { margin: 1px 0 0 38px; font-size: 14px; font-style: italic; }
.whole { margin-top: 8px; padding: 4px 6px; border: 2px solid #000; font-size: 14px; font-weight: 700; }
.total { display: flex; justify-content: space-between; font-size: 15px; font-weight: 700; margin-top: 4px; }
.foot { font-size: 11px; margin-top: 6px; }
</style></head><body>
${opts.restaurant ? `<div class="c shop">${esc(opts.restaurant)}</div>` : ""}
<div class="c station">${esc(STATION_LABEL[st])}</div>
<div class="c table">${esc(o.tableName)}</div>
<div class="c no">${esc(o.number)}</div>
<div class="c meta">${esc(day(when))} &middot; ${esc(hhmm(when))}<br>${o.source === "GUEST" ? "Guest (QR code)" : `Waiter: ${esc(o.waiterName)}`}${o.customerName ? `<br>Guest: ${esc(o.customerName)}` : ""}</div>
${opts.reprint ? `<div class="c"><span class="reprint">REPRINT${opts.copy ? ` #${esc(opts.copy)}` : ""}</span></div>` : ""}
<div class="rule"></div>
${lines || '<div class="c">(no items)</div>'}
${o.note ? `<div class="whole">NOTE: ${esc(o.note)}</div>` : ""}
<div class="rule"></div>
${opts.showPrices ? `<div class="total"><span>TOTAL</span><span>${esc(money(o.total, sym))}</span></div>` : ""}
<div class="c foot">Printed ${esc(hhmm(now))}<br>Developed by www.calstins.com</div>
</body></html>`;
}

// one slip at a time: two tickets arriving together must not fight over the print dialog
let chain: Promise<unknown> = Promise.resolve();
/** Print a slip. Resolves once the browser has been handed the job (a silent printer has already got it; with a dialog, once it opens). */
export function printTicket(o: PrintOrder, opts: PrintOpts = {}): Promise<void> {
  const run = () => new Promise<void>((resolve, reject) => {
    if (typeof document === "undefined") return reject(new Error("Printing is only possible in the browser"));
    const f = document.createElement("iframe");
    f.setAttribute("aria-hidden", "true"); f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
    const done = () => { setTimeout(() => f.remove(), 1500); resolve(); };
    f.onload = () => {
      try { const w = f.contentWindow!; w.focus(); w.print(); setTimeout(done, 400); }
      catch (e) { f.remove(); reject(e instanceof Error ? e : new Error("Could not print")); }
    };
    f.srcdoc = ticketHtml(o, opts); document.body.appendChild(f);
  });
  const next = chain.then(run, run); chain = next.catch(() => undefined); return next;
}
