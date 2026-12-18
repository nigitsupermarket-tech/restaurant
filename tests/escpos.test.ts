// Run: npx tsx tests/escpos.test.ts
// The 80 mm slip as raw ESC/POS bytes (what goes over the Wi-Fi to the printer).
import assert from "node:assert/strict";
import { COLS, wrapText, slipBytes, rasterBytes, encodeText, STATION_BANNER } from "../src/lib/escpos";

// ── a tiny decoder: commands are skipped, text is read back as lines (PC850 for the accented letters) ──
const PC850: Record<number, string> = { 0x8a: "è", 0x82: "é", 0x85: "à", 0x95: "ò", 0x97: "ù", 0x8d: "ì" };
function decode(b: Uint8Array) {
  const lines: string[] = []; let cur = ""; const cmds: string[] = []; let i = 0;
  while (i < b.length) {
    const c = b[i];
    if (c === 0x1b) { const k = b[i + 1]; cmds.push(`ESC ${String.fromCharCode(k)}${k === 0x40 ? "" : " " + b[i + 2]}`); i += k === 0x40 ? 2 : 3; continue; }
    if (c === 0x1d) {
      const k = b[i + 1];
      if (k === 0x56) { cmds.push(`CUT ${b[i + 2]} ${b[i + 3]}`); i += b[i + 2] === 66 || b[i + 2] === 65 ? 4 : 3; continue; }
      if (k === 0x76) { const w = b[i + 4] + b[i + 5] * 256, h = b[i + 6] + b[i + 7] * 256; cmds.push(`RASTER ${w}x${h}`); i += 8 + w * h; continue; }
      cmds.push(`GS ${String.fromCharCode(k)} ${b[i + 2]}`); i += 3; continue;
    }
    if (c === 0x0a) { lines.push(cur); cur = ""; i++; continue; }
    cur += PC850[c] ?? String.fromCharCode(c); i++;
  }
  if (cur) lines.push(cur);
  return { lines, cmds, text: lines.join("\n") };
}
const order = (over: any = {}) => ({ number: "RO-261209-MKLX", tableName: "Table 1", waiterName: "Caleb Opule", createdAt: "2026-12-16T14:51:00.000Z", total: 78500, station: "BAR", customerName: "Paolo", note: null,
  items: [{ itemId: "1", name: "Beer Heineken Alcohol Free Cl 33 Imported", qty: 4, price: 3000 }, { itemId: "2", name: "Cappuccino", qty: 1, price: 3000, note: "extra hot" }], ...over });

// ── wrapping ──
assert.deepEqual(wrapText("short", 10), ["short"]);
assert.deepEqual(wrapText("one two three four", 9), ["one two", "three", "four"]);
assert.deepEqual(wrapText("abcdefghijkl", 5), ["abcde", "fghij", "kl"], "a word longer than the line is broken, never cut off");
assert.deepEqual(wrapText("", 10), [""]);
for (const l of wrapText("Spaghetti alla Carbonara con guanciale croccante e pecorino romano stagionato ".repeat(3), 20)) assert.ok(l.length <= 20, l);
assert.equal(wrapText("Spaghetti alla Carbonara con guanciale croccante", 20).join(" ").replace(/\s+/g, " "), "Spaghetti alla Carbonara con guanciale croccante", "nothing is lost");

// ── encoding ──
assert.deepEqual([...encodeText("è à ò ù ì é")], [0x8a, 0x20, 0x85, 0x20, 0x95, 0x20, 0x97, 0x20, 0x8d, 0x20, 0x82], "Italian accents use code page 850");
assert.deepEqual([...encodeText("₦5,000")], [...encodeText("N5,000")], "the naira sign is not in the printer's code pages: N is printed");
assert.deepEqual([...encodeText("日")], [0x3f], "a letter the printer cannot print becomes ?");

// ── the slip ──
const s = decode(slipBytes(order(), { restaurant: "Little Sicily", showPrices: true, sym: "₦", now: new Date("2026-12-16T14:55:00.000Z") }));
assert.equal(COLS, 48); assert.equal(STATION_BANNER.BAR, "BAR");
assert.ok(s.text.includes("BAR") && !s.text.includes("KITCHEN"), "the bar slip says BAR");
assert.ok(s.text.includes("Table 1") && s.text.includes("RO-261209-MKLX") && s.text.includes("Caleb Opule") && s.text.includes("Paolo"));
assert.ok(s.text.includes("4x Beer Heineken Alcohol Free Cl 33") && s.text.includes("Imported"), "long name wraps onto more lines");
assert.ok(s.lines.some((l) => l.includes("12,000") && l.length <= COLS), "line total right-aligned inside 48 columns");
assert.ok(s.text.includes("extra hot"), "dish note is printed");
assert.ok(s.text.includes("TOTAL") && s.text.includes("N78,500"));
assert.ok(s.text.includes("Developed by www.calstins.com"), "calstins footer");
for (const l of s.lines) assert.ok(l.length <= COLS, `line too wide (${l.length}): ${l}`);
assert.equal(s.cmds[0], "ESC @", "starts with printer reset");
assert.ok(s.cmds.includes("ESC t 2"), "code page 850");
assert.equal(s.cmds[s.cmds.length - 1], "CUT 66 0", "ends with a partial cut");

const k = decode(slipBytes(order({ station: "KITCHEN" }), { showPrices: false }));
assert.ok(k.text.includes("KITCHEN") && !k.text.includes("BAR") && !k.text.includes("12,000") && !k.text.includes("TOTAL"), "kitchen slip, no prices when switched off");
assert.ok(k.text.includes("Developed by www.calstins.com"));

// paper grows with the order
const many = order({ items: Array.from({ length: 40 }, (_, i) => ({ itemId: String(i), name: "Pizza Margherita con bufala campana e basilico fresco " + i, qty: 1, price: 5000 })), note: "Please bring everything at once, one guest is allergic to nuts and another is in a hurry" });
const big = decode(slipBytes(many, { showPrices: true }));
assert.ok(big.lines.length > s.lines.length + 60, "a big order makes a longer slip");
assert.ok(big.text.includes("allergic to nuts") && big.text.includes("in a hurry"), "the whole-order note is wrapped, not cut");
assert.ok(big.text.includes("fresco 39") && big.text.includes("4x ".replace("4", "1")), "last item present (its name wrapped onto a second line)");
assert.equal(decode(slipBytes(order({ items: [] }), {})).text.includes("(no items)"), true);
assert.ok(decode(slipBytes(order(), { reprint: true, copy: 2 })).text.includes("REPRINT #2"));
assert.ok(decode(slipBytes(order({ source: "GUEST" }), {})).text.includes("Guest (QR code)"));
assert.ok(decode(slipBytes(order({ tableName: "Té è à ò" }), {})).text.includes("Té è à ò".replace("é", "é")), "accented names survive");

// ── logo raster ──
const w = 16, h = 3; const gray = new Uint8Array(w * h).fill(255); gray[0] = 0; gray[9] = 0; // two dark dots on row 0 (x=0, x=9)
const r = rasterBytes(gray, w, h);
assert.deepEqual([...r.slice(0, 8)], [0x1d, 0x76, 0x30, 0, 2, 0, 3, 0], "GS v 0, normal density, 2 bytes wide, 3 rows");
assert.equal(r.length, 8 + 2 * 3); assert.equal(r[8], 0b10000000); assert.equal(r[9], 0b01000000); assert.equal(r[10], 0);
const withLogo = decode(slipBytes(order(), { logo: r }));
assert.ok(withLogo.cmds.includes("RASTER 2x3"), "the logo is printed above the slip");
console.log("escpos: all tests passed");
