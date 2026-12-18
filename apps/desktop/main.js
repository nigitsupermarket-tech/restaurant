// Little Sicily POS (Windows desktop app): the restaurant app in its own full-screen window, printing straight to the Wi-Fi printers.
const { app, BrowserWindow, Menu, ipcMain, screen, shell, dialog } = require("electron");
const path = require("node:path"); const fs = require("node:fs");
const { createStaticServer } = require("./staticServer"); const { sendToPrinter } = require("./printClient");

const PORT = 47831;                                   // the backend allows exactly this local address (CORS)
const ROOT = path.join(__dirname, "www");
const START = `http://127.0.0.1:${PORT}/`;
const KIOSK = process.argv.includes("--kiosk");
const WINDOWED = process.argv.includes("--windowed");   // full screen is the default; --windowed starts in an ordinary window
let server = null; const windows = new Set();

// Blank-white-window fixes for fast Windows 10/11 PCs: Chromium's "occlusion tracking" can stop painting a window (second monitor, overlays);
// set LS_SAFE_GFX=1 to turn graphics acceleration off as well if a machine still shows white.
app.commandLine.appendSwitch("disable-features", "CalculateNativeWinOcclusion");
if (process.env.LS_SAFE_GFX === "1") app.disableHardwareAcceleration();

if (!app.requestSingleInstanceLock()) app.quit();
else app.on("second-instance", () => { const w = [...windows][0]; if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });

function openWindow(display) {
  const d = display ?? screen.getPrimaryDisplay();
  const win = new BrowserWindow({
    x: d.bounds.x, y: d.bounds.y, width: d.workAreaSize.width, height: d.workAreaSize.height,
    fullscreen: KIOSK || !WINDOWED, autoHideMenuBar: true, backgroundColor: "#000000", title: "Little Sicily",
    icon: path.join(__dirname, "build", "icon.png"),
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  if (WINDOWED && !KIOSK) win.maximize();
  const tell = (on) => { if (!win.isDestroyed()) win.webContents.send("win:fullscreen-changed", on); };
  win.on("enter-full-screen", () => tell(true)); win.on("leave-full-screen", () => tell(false));
  // never stay white: if the page crashes, stops answering or fails to load, bring it back by itself
  const back = () => { if (!win.isDestroyed()) win.loadURL(START); };
  win.webContents.on("render-process-gone", () => setTimeout(back, 300));
  win.webContents.on("unresponsive", () => setTimeout(() => { if (!win.isDestroyed()) win.webContents.reload(); }, 5000));
  win.webContents.on("did-fail-load", (_e, code, _d, _u, isMain) => { if (isMain && code !== -3) setTimeout(back, 800); });
  win.on("restore", () => { if (!win.isDestroyed()) win.webContents.invalidate(); });
  win.on("show", () => { if (!win.isDestroyed()) win.webContents.invalidate(); });
  win.loadURL(START); windows.add(win); win.on("closed", () => windows.delete(win));
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:\/\//.test(url) && !url.startsWith(START)) shell.openExternal(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (e, url) => { if (!url.startsWith(START)) { e.preventDefault(); if (/^https?:\/\//.test(url)) shell.openExternal(url); } });
  return win;
}
/** A second window on the other monitor (the POS has two screens): Ctrl+N. */
function openOnOtherScreen() {
  const all = screen.getAllDisplays(); const cur = screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  openWindow(all.find((x) => x.id !== cur.id) ?? cur);
}

ipcMain.handle("print:raw", async (_e, args) => sendToPrinter(args || {}));
// the page's slide-down menu controls its own window (full screen hides the title bar, so minimize and quit live there too)
const winOf = (e) => BrowserWindow.fromWebContents(e.sender);
ipcMain.handle("win:fullscreen", (e, on) => { const w = winOf(e); if (!w) return false; if (typeof on === "boolean") w.setFullScreen(on); return w.isFullScreen(); });
ipcMain.handle("win:minimize", (e) => { const w = winOf(e); if (w) w.minimize(); });
ipcMain.handle("win:quit", () => { app.quit(); });

app.whenReady().then(() => {
  if (!fs.existsSync(path.join(ROOT, "index.html"))) { dialog.showErrorBox("Little Sicily", "The app files are missing (www/). Run \"npm run build:web\" first."); return app.quit(); }
  server = createStaticServer(ROOT);
  server.on("error", (e) => { dialog.showErrorBox("Little Sicily", e.code === "EADDRINUSE" ? `Port ${PORT} is already in use by another program. Close it and start the app again.` : String(e)); app.quit(); });
  server.listen(PORT, "127.0.0.1", () => {
    Menu.setApplicationMenu(Menu.buildFromTemplate([{ label: "Window", submenu: [
      { label: "Full screen on / off", accelerator: "F11", click: (_i, w) => w && w.setFullScreen(!w.isFullScreen()) },
      { label: "New window on the other screen", accelerator: "CmdOrCtrl+N", click: openOnOtherScreen },
      { label: "Reload", accelerator: "CmdOrCtrl+R", click: (_i, w) => w && w.reload() },
      { type: "separator" }, { label: "Quit", accelerator: "Alt+F4", role: "quit" } ] }]));
    openWindow();
  });
});
app.on("window-all-closed", () => app.quit());
app.on("will-quit", () => { try { server && server.close(); } catch { /* ignore */ } });
