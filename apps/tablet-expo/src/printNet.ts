// Raw bytes to a Wi-Fi thermal printer (TCP, normally port 9100). The socket is passed in, so the same code is tested in Node against a fake printer.
export interface Conn {
  write(data: any, cb?: (err?: any) => void): any;
  end(): any; destroy(): any;
  on(ev: string, fn: (...a: any[]) => void): any;
  setTimeout?(ms: number): any;
}
export type Connect = (host: string, port: number, onConnect: () => void) => Conn;

const PRIVATE_V4 = [/^10\./, /^192\.168\./, /^172\.(1[6-9]|2\d|3[01])\./, /^169\.254\./, /^127\./];
/** Only printers on the local network may be reached (a private address, or a short local name). */
export function isLanHost(host: string): boolean {
  const h = String(host || "").trim().toLowerCase();
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h)) return h.split(".").every((p) => Number(p) <= 255) && PRIVATE_V4.some((r) => r.test(h));
  return /^[a-z0-9][a-z0-9-]{0,62}(\.local|\.lan|\.home)?$/.test(h);
}

export function sendBytes(connect: Connect, host: string, port: number, bytes: Uint8Array, timeoutMs = 6000): Promise<{ bytes: number }> {
  return new Promise((resolve, reject) => {
    if (!isLanHost(host)) return reject(new Error("That address is not on the local network"));
    if (!Number.isInteger(port) || port < 1 || port > 65535) return reject(new Error("Invalid printer port"));
    if (!bytes.length) return reject(new Error("Nothing to print"));
    if (bytes.length > 2_000_000) return reject(new Error("The slip is too large"));
    let done = false, timer: ReturnType<typeof setTimeout> | undefined; let sock: Conn | undefined;
    const finish = (err: Error | null, val?: { bytes: number }) => { if (done) return; done = true; if (timer) clearTimeout(timer); try { sock?.destroy(); } catch { /* ignore */ } err ? reject(err) : resolve(val!); };
    timer = setTimeout(() => finish(new Error("The printer did not answer (timeout)")), timeoutMs);
    try {
      sock = connect(host, port, () => {
        sock!.write(bytes, (err?: any) => {
          if (err) return finish(err instanceof Error ? err : new Error(String(err)));
          try { sock!.end(); } catch { /* ignore */ }
          setTimeout(() => finish(null, { bytes: bytes.length }), 150);   // let the last bytes leave before closing
        });
      });
      sock.on("error", (e: any) => finish(e instanceof Error ? e : new Error(String(e))));
      sock.on("timeout", () => finish(new Error("The printer did not answer (timeout)")));
    } catch (e) { finish(e instanceof Error ? e : new Error(String(e))); }
  });
}
