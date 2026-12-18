// The 80 mm slip as raw ESC/POS bytes: what the tablet and desktop apps send over the Wi-Fi to a thermal printer (TCP port 9100).
// Pure and unit-tested. 80 mm paper = 48 columns in the printer's normal font. Names and notes WRAP, they are never cut, and the slip has no fixed
// length: the roll simply runs as long as the order needs, then the printer cuts.
import { STATION_LABEL, stationOf } from "./stations";
import { day, hhmm, money, type PrintOpts, type PrintOrder } from "./printTicket";

export const COLS = 48;
export const STATION_BANNER = { KITCHEN: "KITCHEN", BAR: "BAR" } as const;
export const CREDIT_LINE = "Developed by www.calstins.com";
const ESC = 0x1b, GS = 0x1d, LF = 0x0a;

/** Break text into lines of at most `cols` characters, at spaces; a word longer than a line is split, never dropped. */
export function wrapText(s: string, cols: number): string[] {
  const out: string[] = []; let cur = "";
  const push = () => { out.push(cur); cur = ""; };
  for (const raw of s.replace(/\s+/g, " ").trim().split(" ")) {
    let w = raw;
    while (w.length > cols) { if (cur) push(); out.push(w.slice(0, cols)); w = w.slice(cols); }
    if (!w) continue;
    if (!cur) cur = w; else if (cur.length + 1 + w.length <= cols) cur += " " + w; else { push(); cur = w; }
  }
  if (cur || !out.length) push();
  return out;
}

// Code page 850 (ESC t 2) carries every Italian accent. Letters outside it are written without the mark, anything else as "?".
const CP850: Record<string, number> = { "Ç": 0x80, "ü": 0x81, "é": 0x82, "â": 0x83, "ä": 0x84, "à": 0x85, "å": 0x86, "ç": 0x87, "ê": 0x88, "ë": 0x89, "è": 0x8a, "ï": 0x8b, "î": 0x8c, "ì": 0x8d, "Ä": 0x8e, "Å": 0x8f, "É": 0x90, "æ": 0x91, "Æ": 0x92, "ô": 0x93, "ö": 0x94, "ò": 0x95, "û": 0x96, "ù": 0x97, "ÿ": 0x98, "Ö": 0x99, "Ü": 0x9a, "ø": 0x9b, "£": 0x9c, "Ø": 0x9d, "á": 0xa0, "í": 0xa1, "ó": 0xa2, "ú": 0xa3, "ñ": 0xa4, "Ñ": 0xa5, "ª": 0xa6, "º": 0xa7, "¿": 0xa8, "½": 0xab, "¼": 0xac, "¡": 0xad, "«": 0xae, "»": 0xaf, "Á": 0xb5, "Â": 0xb6, "À": 0xb7, "ã": 0xc6, "Ã": 0xc7, "ð": 0xd0, "Ð": 0xd1, "Ê": 0xd2, "Ë": 0xd3, "È": 0xd4, "Í": 0xd6, "Î": 0xd7, "Ï": 0xd8, "Ì": 0xde, "Ó": 0xe0, "ß": 0xe1, "Ô": 0xe2, "Ò": 0xe3, "õ": 0xe4, "Õ": 0xe5, "Ú": 0xe9, "Û": 0xea, "Ù": 0xeb, "ý": 0xec, "Ý": 0xed, "°": 0xf8, "±": 0xf1 };
const PLAIN: Record<string, string> = { "₦": "N", "’": "'", "‘": "'", "“": '"', "”": '"', "–": "-", "—": "-", "…": "...", "×": "x", "·": "-", "€": "EUR", " ": " " };
export function encodeText(s: string): Uint8Array {
  const out: number[] = [];
  for (const ch of s.normalize("NFC")) {
    const rep = PLAIN[ch];
    if (rep !== undefined) { for (const c of rep) out.push(c.charCodeAt(0)); continue; }
    const c = ch.codePointAt(0)!;
    if (c >= 0x20 && c < 0x7f) { out.push(c); continue; }
    if (CP850[ch] !== undefined) { out.push(CP850[ch]); continue; }
    const base = ch.normalize("NFD")[0]; const bc = base.charCodeAt(0);
    out.push(bc >= 0x20 && bc < 0x7f && base !== ch ? bc : 0x3f);
  }
  return Uint8Array.from(out);
}

/** A 1-bit picture as one "GS v 0" raster block. `gray` is w*h values 0-255, row by row; darker than `threshold` prints black. */
export function rasterBytes(gray: Uint8Array, w: number, h: number, threshold = 160): Uint8Array {
  const bw = Math.ceil(w / 8); const out = new Uint8Array(8 + bw * h);
  out.set([GS, 0x76, 0x30, 0, bw & 255, bw >> 8, h & 255, h >> 8]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (gray[y * w + x] < threshold) out[8 + y * bw + (x >> 3)] |= 0x80 >> (x & 7);
  return out;
}

class Buf {
  bytes: number[] = [];
  raw(...n: number[]) { this.bytes.push(...n); return this; }
  text(s: string) { this.bytes.push(...encodeText(s)); return this; }
  line(s = "") { return this.text(s).raw(LF); }
  align(a: 0 | 1 | 2) { return this.raw(ESC, 0x61, a); }
  bold(on: boolean) { return this.raw(ESC, 0x45, on ? 1 : 0); }
  size(n: number) { return this.raw(GS, 0x21, n); }            // 0 normal, 1 double height, 0x11 double height and width
  invert(on: boolean) { return this.raw(GS, 0x42, on ? 1 : 0); } // white on black
}
const twoCol = (l: string, r: string) => l + " ".repeat(Math.max(1, COLS - l.length - r.length)) + r;
const rule = () => "-".repeat(COLS);

/** One dish: "4x Name ..... 12,000". Long names wrap under the name, the price stays on the first line, on the right. */
function dishLines(l: PrintOrder["items"][number], showPrices: boolean, sym: string): string[] {
  const q = `${l.qty}x `; const price = showPrices ? money(l.qty * l.price, sym) : "";
  const nameW = COLS - q.length - (price ? price.length + 1 : 0);
  if (price && nameW < 12) return [...wrapText(l.name, COLS - q.length).map((t, i) => (i ? " ".repeat(q.length) : q) + t), twoCol("", price)];
  const parts = wrapText(l.name, price ? nameW : COLS - q.length);
  return parts.map((t, i) => { const left = (i ? " ".repeat(q.length) : q) + t; return i === 0 && price ? twoCol(left, price) : left; });
}

/** The whole slip. `opts.logo` is a raster block (see rasterBytes) printed first. */
export function slipBytes(o: PrintOrder, opts: PrintOpts & { logo?: Uint8Array } = {}): Uint8Array {
  const sym = opts.sym ?? "₦"; const st = stationOf(o); const when = new Date(o.createdAt); const now = opts.now ?? new Date();
  const b = new Buf().raw(ESC, 0x40, ESC, 0x74, 2).align(1);
  if (opts.logo?.length) { for (const x of opts.logo) b.bytes.push(x); b.line(); } // no spread: a big logo could overflow the argument limit on some engines
  if (opts.restaurant) b.bold(true).line(opts.restaurant.toUpperCase()).bold(false);
  b.invert(true).size(0x11).line(` ${STATION_BANNER[st]} `).size(0).invert(false);
  b.size(0x11).bold(true); for (const t of wrapText(o.tableName, COLS / 2)) b.line(t); b.size(0).line(o.number).bold(false);
  b.line(`${day(when)} - ${hhmm(when)}`);
  b.line(o.source === "GUEST" ? "Guest (QR code)" : `Waiter: ${o.waiterName}`);
  if (o.customerName) for (const t of wrapText(`Customer: ${o.customerName}`, COLS)) b.line(t);
  if (opts.reprint) b.bold(true).line(`** REPRINT${opts.copy ? ` #${opts.copy}` : ""} **`).bold(false);
  b.align(0).line(rule());
  if (!o.items?.length) b.align(1).line("(no items)").align(0);
  for (const l of o.items ?? []) {
    b.bold(true).size(1); for (const t of dishLines(l, !!opts.showPrices, sym)) b.line(t); b.size(0).bold(false);
    if (l.note) for (const t of wrapText(l.note, COLS - 3)) b.line(`>> ${t}`);
  }
  if (o.note) { b.line(); b.bold(true); for (const t of wrapText(`NOTE: ${o.note}`, COLS)) b.line(t); b.bold(false); }
  b.line(rule());
  if (opts.showPrices) b.bold(true).size(1).line(twoCol("TOTAL", money(o.total, sym))).size(0).bold(false);
  b.align(1).line(`${STATION_LABEL[st]} slip - printed ${hhmm(now)}`).line(CREDIT_LINE);
  b.raw(ESC, 0x64, 4, GS, 0x56, 66, 0); // feed, then a partial cut
  return Uint8Array.from(b.bytes);
}
