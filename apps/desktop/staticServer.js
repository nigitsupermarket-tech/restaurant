// Serves the bundled web app (www/) on 127.0.0.1 so the pages open exactly like on the website (/floor/, /login/ ...).
const http = require("node:http"); const fs = require("node:fs"); const path = require("node:path");
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".txt": "text/plain; charset=utf-8", ".woff": "font/woff", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };

function resolveFile(root, urlPath) {
  let p; try { p = decodeURIComponent(urlPath.split("?")[0].split("#")[0]); } catch { return null; }
  const full = path.normalize(path.join(root, p));
  if (full !== root && !full.startsWith(root + path.sep)) return null;            // never outside www/
  const tries = [full, path.join(full, "index.html"), full + ".html"];
  for (const t of tries) { try { if (fs.statSync(t).isFile()) return t; } catch { /* next */ } }
  return null;
}
function createStaticServer(root) {
  const base = path.resolve(root);
  return http.createServer((req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405); return res.end(); }
    const file = resolveFile(base, req.url || "/") ?? path.join(base, "404.html");
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404, { "content-type": "text/plain" }); return res.end("Not found"); }
      const found = file !== path.join(base, "404.html");
      res.writeHead(found ? 200 : 404, { "content-type": MIME[path.extname(file).toLowerCase()] ?? "application/octet-stream", "cache-control": "no-cache" });
      res.end(req.method === "HEAD" ? undefined : buf);
    });
  });
}
module.exports = { createStaticServer, resolveFile };
