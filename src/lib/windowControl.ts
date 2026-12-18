"use client";
import { useCallback, useEffect, useState } from "react";

/** Full screen on or off. In the desktop app it is the app's own window (starts full screen); on the web it is the browser's Fullscreen API. */
export function useFullscreen() {
  const [on, setOn] = useState(false); const [can, setCan] = useState(false);
  useEffect(() => {
    const app = window.littleSicily?.fullscreen;
    if (app) { setCan(true); app.get().then(setOn).catch(() => {}); return app.onChange(setOn); }
    setCan(typeof document.documentElement.requestFullscreen === "function");   // iPhones and iPads have none
    const u = () => setOn(!!document.fullscreenElement); u();
    document.addEventListener("fullscreenchange", u); return () => document.removeEventListener("fullscreenchange", u);
  }, []);
  const toggle = useCallback(async () => {
    const app = window.littleSicily?.fullscreen;
    try {
      if (app) setOn(await app.set(!on));
      else if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch { /* the browser refused: nothing to do */ }
  }, [on]);
  return { on, can, toggle };
}
/** Minimize / quit exist only in the desktop app (a web page cannot close the browser). */
export const appWindow = () => (typeof window !== "undefined" && window.littleSicily?.quit ? { minimize: () => window.littleSicily!.minimize?.(), quit: () => window.littleSicily!.quit!() } : null);
