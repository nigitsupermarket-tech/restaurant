// Sends raw ESC/POS bytes to a Wi-Fi thermal printer (TCP, normally port 9100). Used by the desktop app's main process.
const net = require("node:net");

const PRIVATE_V4 = [/^10\./, /^192\.168\./, /^172\.(1[6-9]|2\d|3[01])\./, /^169\.254\./, /^127\./];
/** Only printers on the local network may be reached: the page cannot use this to talk to the wider internet. */
function isLanHost(host) {
  const h = String(host || "").trim().toLowerCase();
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h)) return h.split(".").every((p) => Number(p) <= 255) && PRIVATE_V4.some((r) => r.test(h));
  return /^[a-z0-9][a-z0-9-]{0,62}(\.local|\.lan|\.home)?$/.test(h);   // a printer's own name on the local network
}

function sendToPrinter({ host, port = 9100, data, timeoutMs = 6000 }) {
  return new Promise((resolve, reject) => {
    if (!isLanHost(host)) return reject(new Error("That address is not on the local network"));
    const p = Number(port); if (!Number.isInteger(p) || p < 1 || p > 65535) return reject(new Error("Invalid printer port"));
    const bytes = Buffer.from(String(data || ""), "base64"); if (!bytes.length) return reject(new Error("Nothing to print"));
    if (bytes.length > 2_000_000) return reject(new Error("The slip is too large"));
    let done = false; const sock = new net.Socket();
    const finish = (err, val) => { if (done) return; done = true; sock.destroy(); err ? reject(err) : resolve(val); };
    sock.setTimeout(timeoutMs, () => finish(new Error("The printer did not answer (timeout)")));
    sock.once("error", (e) => finish(e));
    sock.connect(p, host, () => sock.end(bytes, () => setTimeout(() => finish(null, { bytes: bytes.length }), 150)));  // end() flushes, then close
  });
}
module.exports = { sendToPrinter, isLanHost };
