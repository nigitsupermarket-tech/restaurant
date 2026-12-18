// What the page can ask of the computer: send bytes to a printer, and control its own window (full screen, minimize, quit). Everything else stays inside the sandbox.
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("littleSicily", {
  printRaw: (host, port, data) => ipcRenderer.invoke("print:raw", { host, port, data }),
  fullscreen: {
    get: () => ipcRenderer.invoke("win:fullscreen"),
    set: (on) => ipcRenderer.invoke("win:fullscreen", !!on),
    onChange: (cb) => { const f = (_e, on) => cb(!!on); ipcRenderer.on("win:fullscreen-changed", f); return () => ipcRenderer.removeListener("win:fullscreen-changed", f); },
  },
  minimize: () => ipcRenderer.invoke("win:minimize"),
  quit: () => ipcRenderer.invoke("win:quit"),
  platform: process.platform,
});
