// Sends a slip to the right printer. Two ways, one call:
//  - the desktop app (Electron): raw ESC/POS over the Wi-Fi, through the app's own network socket
//    (the Android tablet app is a separate Expo / React Native app in apps/tablet-expo with its own printing code)
//  - the website: the browser's print dialog, as before (a website cannot open a socket to a printer)
// The server is never involved in the printing itself; it only keeps the count (see printNow in the backend).
import { NATIVE_APP } from "./appMode";
import { get, post, rs } from "./api";
import { LOGO_BLACK } from "./brand";
import { rasterBytes, slipBytes } from "./escpos";
import { explainPrintError, printersFrom, targetFor, toBase64, type PrinterTarget, type Printers } from "./printers";
import { printTicket, type PrintOpts, type PrintOrder } from "./printTicket";
import { stationOf } from "./stations";
import type { Order, Station } from "./types";

declare global {
  interface Window {
    littleSicily?: {
      printRaw(host: string, port: number, base64: string): Promise<{ bytes: number }>; platform?: string;
      /** the desktop app's window: full screen on/off, minimize, quit */
      fullscreen?: { get(): Promise<boolean>; set(on: boolean): Promise<boolean>; onChange(cb: (on: boolean) => void): () => void };
      minimize?(): Promise<void>; quit?(): Promise<void>;
    };
  }
}

/** Can this device print straight to a Wi-Fi printer? (the apps can, a web page cannot) */
export const canPrintDirect = (): boolean => typeof window !== "undefined" && !!window.littleSicily;

/** Bytes to a printer. Rejects when the printer does not answer. */
export async function sendRaw(t: PrinterTarget, bytes: Uint8Array): Promise<void> {
  const data = toBase64(bytes);
  if (window.littleSicily) { await window.littleSicily.printRaw(t.host, t.port, data); return; }
  throw new Error("Direct printing needs the desktop app");
}

// ── where the printers are (set once by the admin in Settings) ──
const K_PRINTERS = "rs_printers";
/** Fresh from the server; if the internet is down, the last known addresses (printing itself only needs the local Wi-Fi). */
export async function loadPrinters(): Promise<Printers> {
  try { const p = printersFrom(await get<any>(rs("/settings"))); try { localStorage.setItem(K_PRINTERS, JSON.stringify(p)); } catch { /* ignore */ } return p; }
  catch { try { const c = JSON.parse(localStorage.getItem(K_PRINTERS) || "null"); if (c && typeof c === "object") return { kitchen: c.kitchen ?? null, bar: c.bar ?? null }; } catch { /* ignore */ } return printersFrom(null); }
}

// ── the logo at the top of the slip (black on white, 320 dots wide) ──
let logo: Promise<Uint8Array | undefined> | null = null;
function loadLogo(): Promise<Uint8Array | undefined> {
  return (logo ??= (async () => {
    try {
      const img = new Image(); img.src = LOGO_BLACK; await img.decode();
      const w = 320, h = Math.max(8, Math.round((img.height * w) / img.width));
      const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); if (!g) return undefined;
      g.fillStyle = "#fff"; g.fillRect(0, 0, w, h); g.drawImage(img, 0, 0, w, h);
      const px = g.getImageData(0, 0, w, h).data; const gray = new Uint8Array(w * h);
      for (let i = 0; i < gray.length; i++) gray[i] = (px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11) | 0;
      return rasterBytes(gray, w, h);
    } catch { return undefined; } // no logo is better than no slip
  })());
}

/** Print one slip. In the apps it goes to the printer of the ticket's station; on the website the browser prints it. */
export async function printSlip(o: PrintOrder, opts: PrintOpts = {}, printers?: Printers): Promise<void> {
  if (!NATIVE_APP && !canPrintDirect()) return printTicket(o, opts);
  const st: Station = stationOf(o); let t: PrinterTarget | null = null;
  try {
    t = targetFor(printers ?? (await loadPrinters()), st);
    await sendRaw(t, slipBytes(o, { ...opts, logo: await loadLogo() }));
  } catch (e) { throw new Error(explainPrintError(e, st, t)); }
}

/** The Print button on a ticket: asks the server to count it (first press = the real print, later = a reprint), then prints. */
export async function printOrder(o: Order, opts: PrintOpts = {}, printers?: Printers): Promise<{ first: boolean; copy: number }> {
  const r = await post<{ order: Order; first: boolean; copy: number }>(rs(`/orders/${o.id}/print`));
  await printSlip({ ...o, ...r.order }, { ...opts, reprint: !r.first, copy: r.first ? undefined : r.copy }, printers);
  return { first: r.first, copy: r.copy };
}

/** Same flag the station screens use: show prices on the slip (on by default). */
export const slipOptions = (site: { name: string; currencySymbol: string }): PrintOpts => {
  let prices = true; try { prices = localStorage.getItem("rs_print_prices") !== "0"; } catch { /* ignore */ }
  return { restaurant: site.name, showPrices: prices, sym: site.currencySymbol };
};
