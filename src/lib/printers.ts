// Which printer a slip goes to (pure, unit-tested). The kitchen printer and the bar printer are set once in Admin -> Settings; the apps read
// the addresses and send each slip straight to the right one over the restaurant's Wi-Fi.
import type { Station } from "./types";
import { STATION_LABEL } from "./stations";

export interface PrinterTarget { host: string; port: number }
export interface Printers { kitchen: PrinterTarget | null; bar: PrinterTarget | null }
export const DEFAULT_PORT = 9100;

const one = (ip: unknown, port: unknown): PrinterTarget | null => {
  const host = typeof ip === "string" ? ip.trim() : ""; if (!host) return null;
  const p = Number(port); return { host, port: Number.isInteger(p) && p > 0 && p < 65536 ? p : DEFAULT_PORT };
};
/** The restaurant settings → the two printers. */
export const printersFrom = (s: any): Printers => ({ kitchen: one(s?.kitchenPrinterIp, s?.kitchenPrinterPort), bar: one(s?.barPrinterIp, s?.barPrinterPort) });

export class PrinterNotSetError extends Error {
  constructor(station: Station) { super(`The ${STATION_LABEL[station].toLowerCase()} printer is not set. Ask an admin to enter its address in Settings (Printers).`); this.name = "PrinterNotSetError"; }
}
/** Where a slip for this station goes. */
export function targetFor(p: Printers, station: Station): PrinterTarget {
  const t = station === "BAR" ? p.bar : p.kitchen;
  if (!t) throw new PrinterNotSetError(station);
  return t;
}

export function toBase64(bytes: Uint8Array): string {
  let s = ""; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** A sentence for the waiter. A setting that is missing is shown as it is; a printer that does not answer gets the usual causes. */
export function explainPrintError(e: unknown, station: Station, t: PrinterTarget | null): string {
  if (e instanceof PrinterNotSetError) return e.message;
  const where = t ? ` (${t.host})` : "";
  return `Could not reach the ${STATION_LABEL[station].toLowerCase()} printer${where}. Check that it is switched on and on the same Wi-Fi as this device.`;
}
