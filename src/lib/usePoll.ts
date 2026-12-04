"use client";
import { useEffect, useRef } from "react";
/** Run `fn` now and every `ms` while the tab is visible; run once more when the tab comes back. (The server is serverless, so screens poll instead of holding a connection open.) */
export function usePoll(fn: () => void | Promise<void>, ms: number, on = true) {
  const ref = useRef(fn); ref.current = fn;
  useEffect(() => {
    if (!on) return;
    let stop = false;
    const run = () => { if (!stop && document.visibilityState === "visible") Promise.resolve(ref.current()).catch(() => {}); };
    run();
    const t = setInterval(run, ms); document.addEventListener("visibilitychange", run);
    return () => { stop = true; clearInterval(t); document.removeEventListener("visibilitychange", run); };
  }, [ms, on]);
}
