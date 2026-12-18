// Runs in Node: the printing path of the tablet app against a fake Wi-Fi printer (a local TCP server).
import net from "node:net";
import assert from "node:assert/strict";
import { isLanHost, sendBytes, type Connect } from "../src/printNet";
import { slipBytes } from "../src/shared/escpos";
import { printersFrom, targetFor } from "../src/shared/printers";
import { LOGO_RASTER_BASE64 } from "../src/logoRaster";
import { needsRefresh } from "../src/shared/session";
import { sentTo } from "../src/shared/stations";
import { addToCart, cartTotal, setQty } from "../src/shared/menu";

const connect: Connect = (host, port, cb) => net.createConnection({ host, port }, cb) as any;
const fakePrinter = async () => {
  const got: Buffer[] = []; const s = net.createServer((c) => { const p: Buffer[] = []; c.on("data", (d) => p.push(d)); c.on("end", () => got.push(Buffer.concat(p))); });
  await new Promise<void>((r) => s.listen(0, "127.0.0.1", r)); return { s, got, port: (s.address() as net.AddressInfo).port };
};
const logo = new Uint8Array(Buffer.from(LOGO_RASTER_BASE64, "base64"));

(async () => {
  // the local-network rule
  for (const ok of ["192.168.1.50", "10.0.0.7", "172.16.4.2", "172.31.255.1", "printer-kitchen", "xprinter.local"]) assert.ok(isLanHost(ok), ok);
  for (const bad of ["8.8.8.8", "172.32.0.1", "1.1.1.1", "evil.example.com", "999.1.1.1", "", "http://x"]) assert.ok(!isLanHost(bad), bad);
  await assert.rejects(sendBytes(connect, "8.8.8.8", 9100, new Uint8Array([1])), /local network/);
  await assert.rejects(sendBytes(connect, "127.0.0.1", 0, new Uint8Array([1])), /port/);
  await assert.rejects(sendBytes(connect, "127.0.0.1", 9100, new Uint8Array()), /Nothing/);

  // each station's slip reaches its own printer, with the logo, the credit and the cut
  const k = await fakePrinter(), b = await fakePrinter();
  const cfg = printersFrom({ kitchenPrinterIp: "127.0.0.1", kitchenPrinterPort: k.port, barPrinterIp: "127.0.0.1", barPrinterPort: b.port });
  const base: any = { number: "RO-1", tableName: "Table 4", waiterName: "Wendy", createdAt: new Date().toISOString(), total: 0 };
  const tickets = [
    { ...base, station: "KITCHEN", items: [{ itemId: "1", name: "Pizza Margherita", qty: 2, price: 5000 }], total: 10000 },
    { ...base, station: "BAR", items: [{ itemId: "2", name: "Beer Ichnusa Cl 33 Imported", qty: 3, price: 3500, note: "cold" }], total: 10500 },
  ];
  for (const t of tickets) { const to = targetFor(cfg, t.station); const r = await sendBytes(connect, to.host, to.port, slipBytes(t, { restaurant: "Little Sicily", showPrices: true, logo })); assert.ok(r.bytes > 200); }
  await new Promise((r) => setTimeout(r, 250));
  const text = (x: Buffer) => x.toString("latin1");
  assert.equal(k.got.length, 1); assert.equal(b.got.length, 1);
  assert.ok(text(k.got[0]).includes("KITCHEN") && text(k.got[0]).includes("Pizza Margherita") && !text(k.got[0]).includes("Ichnusa"));
  assert.ok(text(b.got[0]).includes("BAR") && text(b.got[0]).includes("Ichnusa") && !text(b.got[0]).includes("Margherita"));
  for (const x of [k.got[0], b.got[0]]) {
    assert.ok(text(x).includes("Developed by www.calstins.com"));
    assert.ok(x.includes(Buffer.from([0x1d, 0x76, 0x30])), "logo raster block (GS v 0) is on the slip");
    assert.deepEqual([...x.subarray(x.length - 4)], [0x1d, 0x56, 0x42, 0x00], "ends with the cut");
  }
  k.s.close(); b.s.close();

  // a printer that is off: the answer comes back, it does not hang
  const t0 = Date.now(); await assert.rejects(sendBytes(connect, "127.0.0.1", 1, new Uint8Array([1]), 1500)); assert.ok(Date.now() - t0 < 3000);

  // shared helpers the screens use
  assert.equal(sentTo([{ station: "KITCHEN" }, { station: "BAR" }]), "Kitchen and Bar");
  const c = setQty(addToCart(addToCart([], { id: "a", name: "A", price: 100 }), { id: "a", name: "A", price: 100 }), 0, 3); assert.equal(cartTotal(c), 300);
  const jwt = (exp: number) => `x.${Buffer.from(JSON.stringify({ exp })).toString("base64url")}.y`;
  assert.ok(needsRefresh(jwt(Math.floor(Date.now() / 1000) + 60), Date.now(), 5 * 60_000)); assert.ok(!needsRefresh(jwt(Math.floor(Date.now() / 1000) + 3600), Date.now(), 5 * 60_000));
  console.log("tablet-expo: all tests passed");
})().catch((e) => { console.error(e); process.exit(1); });
