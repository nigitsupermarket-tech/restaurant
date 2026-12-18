// Run: npx tsx tests/printers.test.ts
// Which printer a slip goes to, and what the waiter is told when it cannot print.
import assert from "node:assert/strict";
import { printersFrom, targetFor, toBase64, explainPrintError, PrinterNotSetError } from "../src/lib/printers";

const cfg = printersFrom({ kitchenPrinterIp: "192.168.1.50", kitchenPrinterPort: null, barPrinterIp: " 192.168.1.51 ", barPrinterPort: 9101 });
assert.deepEqual(cfg.kitchen, { host: "192.168.1.50", port: 9100 }, "no port = 9100");
assert.deepEqual(cfg.bar, { host: "192.168.1.51", port: 9101 });
assert.deepEqual(printersFrom({}), { kitchen: null, bar: null }); assert.deepEqual(printersFrom(null), { kitchen: null, bar: null });
assert.equal(printersFrom({ kitchenPrinterIp: "", barPrinterIp: "10.0.0.2" }).kitchen, null, "an empty address means no printer");

// the kitchen slip goes to the kitchen printer, the bar slip to the bar printer
assert.deepEqual(targetFor(cfg, "KITCHEN"), { host: "192.168.1.50", port: 9100 });
assert.deepEqual(targetFor(cfg, "BAR"), { host: "192.168.1.51", port: 9101 });
assert.throws(() => targetFor(printersFrom({ barPrinterIp: "10.0.0.2" }), "KITCHEN"), (e: any) => e instanceof PrinterNotSetError && /kitchen printer is not set/i.test(e.message) && /Settings/.test(e.message));
assert.throws(() => targetFor(printersFrom(null), "BAR"), /bar printer is not set/i);

// base64 of raw bytes (the native bridges take text)
assert.equal(toBase64(Uint8Array.from([0x1b, 0x40, 0x41])), "G0BB");
assert.equal(toBase64(new Uint8Array(0)), "");
const big = new Uint8Array(100_000).map((_, i) => i & 255); assert.equal(Buffer.from(toBase64(big), "base64").equals(Buffer.from(big)), true, "large slips survive the conversion");

// what the waiter reads when it fails
assert.match(explainPrintError(new Error("ECONNREFUSED"), "BAR", { host: "192.168.1.51", port: 9100 }), /bar printer.*192\.168\.1\.51.*on and on the same Wi-Fi/i);
assert.match(explainPrintError(new Error("timeout"), "KITCHEN", { host: "10.0.0.5", port: 9100 }), /kitchen printer/i);
assert.equal(explainPrintError(new PrinterNotSetError("KITCHEN"), "KITCHEN", null), new PrinterNotSetError("KITCHEN").message, "a missing setting is shown as it is");
console.log("printers: all tests passed");
