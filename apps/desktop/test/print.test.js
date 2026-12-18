// Run: node test/print.test.js
// The desktop app's printing: a fake Wi-Fi printer (TCP server) receives exactly the bytes sent; bad targets are refused.
const assert = require("node:assert/strict"); const net = require("node:net"); const http = require("node:http"); const fs = require("node:fs"); const os = require("node:os"); const path = require("node:path");
const { sendToPrinter, isLanHost } = require("../printClient"); const { createStaticServer, resolveFile } = require("../staticServer");

(async () => {
  assert.equal(isLanHost("192.168.1.50"), true); assert.equal(isLanHost("10.0.0.7"), true); assert.equal(isLanHost("172.16.4.1"), true); assert.equal(isLanHost("127.0.0.1"), true);
  assert.equal(isLanHost("8.8.8.8"), false, "the internet is not a printer"); assert.equal(isLanHost("172.32.0.1"), false); assert.equal(isLanHost("192.168.1.999"), false); assert.equal(isLanHost("example.com"), false);
  assert.equal(isLanHost("bar-printer.local"), true); assert.equal(isLanHost("xprinter"), true); assert.equal(isLanHost(""), false);

  // a fake printer
  const got = []; const srv = net.createServer((s) => { const parts = []; s.on("data", (d) => parts.push(d)); s.on("end", () => got.push(Buffer.concat(parts))); });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r)); const port = srv.address().port;
  const slip = Buffer.concat([Buffer.from([0x1b, 0x40]), Buffer.from("BAR\nDeveloped by www.calstins.com\n"), Buffer.alloc(70_000, 0x41), Buffer.from([0x1d, 0x56, 0x42, 0x00])]);
  const r = await sendToPrinter({ host: "127.0.0.1", port, data: slip.toString("base64") });
  assert.equal(r.bytes, slip.length); await new Promise((r2) => setTimeout(r2, 100));
  assert.equal(got.length, 1); assert.ok(got[0].equals(slip), "the printer received exactly the slip, including the cut command");

  await assert.rejects(sendToPrinter({ host: "8.8.8.8", port: 9100, data: "AA==" }), /local network/);
  await assert.rejects(sendToPrinter({ host: "127.0.0.1", port: 70000, data: "AA==" }), /port/i);
  await assert.rejects(sendToPrinter({ host: "127.0.0.1", port, data: "" }), /Nothing to print/);
  srv.close(); await assert.rejects(sendToPrinter({ host: "127.0.0.1", port, data: "AA==", timeoutMs: 1000 }), /ECONNREFUSED/, "a printer that is off gives an error, not silence");
  // a printer that accepts but never answers (hangs): the timeout ends it
  const hang = net.createServer(() => {}); await new Promise((r2) => hang.listen(0, "127.0.0.1", r2));
  // (connect succeeds and the write completes, so this resolves: printers do not answer; the timeout only guards a connect that stalls)
  await sendToPrinter({ host: "127.0.0.1", port: hang.address().port, data: "AA==", timeoutMs: 1000 }); hang.close();

  // the static server: pages open like on the website, nothing outside www/ is served
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ls-www-")); fs.mkdirSync(path.join(root, "floor")); fs.writeFileSync(path.join(root, "index.html"), "HOME"); fs.writeFileSync(path.join(root, "floor", "index.html"), "FLOOR"); fs.writeFileSync(path.join(root, "404.html"), "NOPE"); fs.writeFileSync(path.join(root, "secret.txt"), "x");
  assert.equal(resolveFile(root, "/floor/"), path.join(root, "floor", "index.html")); assert.equal(resolveFile(root, "/floor?id=1"), path.join(root, "floor", "index.html")); assert.equal(resolveFile(root, "/"), path.join(root, "index.html"));
  assert.equal(resolveFile(root, "/../etc/passwd"), null, "no way out of the folder"); assert.equal(resolveFile(root, "/%2e%2e/%2e%2e/etc/passwd"), null); assert.equal(resolveFile(root, "/nothing"), null);
  const web = createStaticServer(root); await new Promise((r2) => web.listen(0, "127.0.0.1", r2)); const wp = web.address().port;
  const fetchText = (p) => new Promise((res, rej) => http.get({ host: "127.0.0.1", port: wp, path: p }, (m) => { let b = ""; m.on("data", (d) => (b += d)); m.on("end", () => res([m.statusCode, b])); }).on("error", rej));
  assert.deepEqual(await fetchText("/floor/"), [200, "FLOOR"]); assert.deepEqual(await fetchText("/missing/"), [404, "NOPE"]); assert.equal((await fetchText("/..%2f..%2fetc%2fpasswd"))[0], 404);
  web.close(); fs.rmSync(root, { recursive: true, force: true });
  console.log("desktop: all tests passed");
})().catch((e) => { console.error(e); process.exit(1); });
