// Builds the tablet flavour of the web app (NEXT_PUBLIC_APP_MODE=tablet: tables and orders only, no dashboard) and copies it into ./www
const { execSync } = require("node:child_process"); const fs = require("node:fs"); const path = require("node:path");
const web = path.resolve(__dirname, "..", "..", ".."); const out = path.join(web, "out"); const www = path.resolve(__dirname, "..", "www");
if (!process.env.NEXT_PUBLIC_API_URL && !require("node:fs").existsSync(path.join(web, ".env.production"))) {
  console.error("\nSet NEXT_PUBLIC_API_URL first (the backend address the app talks to), for example:\n  NEXT_PUBLIC_API_URL=https://your-backend.vercel.app/api/v1 npm run build:web\n"); process.exit(1);
}
if (!process.argv.includes("--no-build")) execSync("npm run build:tablet", { cwd: web, stdio: "inherit" });
if (!fs.existsSync(path.join(out, "index.html"))) throw new Error("The web build produced no out/index.html");
fs.rmSync(www, { recursive: true, force: true }); fs.cpSync(out, www, { recursive: true });
console.log("Copied the web build to", www);
