"use client";
import { useCallback, useEffect, useRef, useState } from "react";
/** A short two-note chime made in the browser (no sound file). Browsers only allow sound after a tap, so `unlock` must be called from one. */
export function useBeep() {
  const ctx = useRef<AudioContext | null>(null); const [ready, setReady] = useState(false);
  const unlock = useCallback(() => {
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext; if (!AC) return;
      ctx.current ??= new AC(); ctx.current.resume().then(() => setReady(ctx.current?.state === "running")).catch(() => {});
    } catch { /* no audio */ }
  }, []);
  useEffect(() => { const f = () => unlock(); window.addEventListener("pointerdown", f, { once: true }); return () => window.removeEventListener("pointerdown", f); }, [unlock]);
  const beep = useCallback(() => {
    const c = ctx.current; if (!c || c.state !== "running") return false;
    const note = (f: number, t: number) => { const o = c.createOscillator(), g = c.createGain(); o.type = "sine"; o.frequency.value = f; o.connect(g); g.connect(c.destination);
      g.gain.setValueAtTime(0.0001, c.currentTime + t); g.gain.exponentialRampToValueAtTime(0.35, c.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + t + 0.4); o.start(c.currentTime + t); o.stop(c.currentTime + t + 0.45); };
    note(880, 0); note(1175, 0.22); note(880, 0.6); note(1175, 0.82); return true;
  }, []);
  return { ready, unlock, beep };
}
