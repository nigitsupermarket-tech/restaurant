// Printing from the tablet: ask the server to count the print, build the slip, send it to the printer of that ticket's station over the Wi-Fi.
import TcpSocket from "react-native-tcp-socket";
import { Buffer } from "buffer";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { get, post, rs } from "./api";
import { slipBytes } from "./shared/escpos";
import { explainPrintError, printersFrom, targetFor, type PrinterTarget, type Printers } from "./shared/printers";
import type { PrintOpts, PrintOrder } from "./shared/printTicket";
import { stationOf } from "./shared/stations";
import type { Order, Station } from "./shared/types";
import { LOGO_RASTER_BASE64 } from "./logoRaster";
import { sendBytes, type Connect } from "./printNet";

const connect: Connect = (host, port, onConnect) => TcpSocket.createConnection({ host, port }, onConnect) as any;
const LOGO = new Uint8Array(Buffer.from(LOGO_RASTER_BASE64, "base64"));
const K_PRINTERS = "rs_printers";

/** Printer addresses: fresh from the server (set by an admin in Settings); if the internet is down, the last known ones. */
export async function loadPrinters(): Promise<Printers> {
  try { const p = printersFrom(await get<any>(rs("/settings"))); await AsyncStorage.setItem(K_PRINTERS, JSON.stringify(p)).catch(() => {}); return p; }
  catch {
    try { const c = JSON.parse((await AsyncStorage.getItem(K_PRINTERS)) || "null"); if (c && typeof c === "object") return { kitchen: c.kitchen ?? null, bar: c.bar ?? null }; } catch { /* ignore */ }
    return printersFrom(null);
  }
}

/** One slip to the printer of its station. Throws a sentence the waiter can act on. */
export async function printSlip(o: PrintOrder, opts: PrintOpts = {}, printers?: Printers): Promise<void> {
  const st: Station = stationOf(o); let t: PrinterTarget | null = null;
  try { t = targetFor(printers ?? (await loadPrinters()), st); await sendBytes(connect, t.host, t.port, slipBytes(o, { ...opts, logo: LOGO })); }
  catch (e) { throw new Error(explainPrintError(e, st, t)); }
}

/** The Print button: the server counts it (first press = the real print, later = a marked reprint), then the slip is printed. */
export async function printOrder(o: Order, opts: PrintOpts = {}, printers?: Printers): Promise<{ first: boolean; copy: number }> {
  const r = await post<{ order: Order; first: boolean; copy: number }>(rs(`/orders/${o.id}/print`));
  await printSlip({ ...o, ...r.order }, { ...opts, reprint: !r.first, copy: r.first ? undefined : r.copy }, printers);
  return { first: r.first, copy: r.copy };
}

/** "Show prices on the slip": on unless switched off. */
export const slipOptions = (site: { name: string; currencySymbol: string }): PrintOpts => ({ restaurant: site.name, showPrices: true, sym: site.currencySymbol });
