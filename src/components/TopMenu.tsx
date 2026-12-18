"use client";
import { ReactNode, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronUp, Home, LogOut, Maximize2, Minimize2, Minus, Power } from "lucide-react";
import type { Site } from "@/lib/types";
import { LogoMark } from "./Logo";
import { appWindow, useFullscreen } from "@/lib/windowControl";

/**
 * The screen's menu. It is hidden so the whole screen is for the work; a small tab at the top centre slides it down.
 * Home, full screen on/off, (desktop app: minimize and quit), the signed-in name and sign out. Touch friendly: every button is 44 px or more.
 */
export function TopMenu({ site, role, name, home, atHome, bar, back, onLogout, path }: { site: Site; role: string; name: string; home: string; atHome: boolean; bar?: ReactNode; back?: ReactNode; onLogout: () => void; path: string }) {
  const [open, setOpen] = useState(false); const fs = useFullscreen(); const win = appWindow();
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => { if (!open) return; const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false); window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [open]);
  const btn = "flex h-11 items-center gap-2 rounded-xl px-3.5 text-sm font-semibold text-gray-800 transition hover:bg-gray-100 active:bg-gray-200 touch-manipulation select-none";
  return (
    <div className="no-print">
      {!open && (
        <button onClick={() => setOpen(true)} aria-label="Open the menu" aria-expanded={false}
          className="fixed left-1/2 top-0 z-40 flex h-8 w-20 -translate-x-1/2 touch-manipulation items-center justify-center rounded-b-2xl bg-black/70 text-white shadow-lg backdrop-blur transition hover:bg-black/85 active:scale-95">
          <ChevronDown className="h-5 w-5" />
        </button>
      )}
      <div onClick={() => setOpen(false)} className={`fixed inset-0 z-40 bg-black/40 transition-opacity duration-300 ${open ? "opacity-100" : "pointer-events-none opacity-0"}`} aria-hidden />
      <header inert={!open} className={`fixed inset-x-0 top-0 z-50 border-b border-gray-200 bg-white shadow-2xl transition-transform duration-300 ease-out ${open ? "translate-y-0" : "-translate-y-full"}`}>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex min-w-0 items-center gap-3">{back}<LogoMark site={site} sub={role} size={32} /></div>
          <div className="flex flex-wrap items-center gap-1">
            {bar}
            {!atHome && <Link href={home} className={btn}><Home className="h-5 w-5" />Home</Link>}
            {fs.can && <button onClick={fs.toggle} className={btn} aria-pressed={fs.on}>{fs.on ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}{fs.on ? "Exit full screen" : "Full screen"}</button>}
            {win && <button onClick={() => win.minimize()} className={btn}><Minus className="h-5 w-5" />Minimize</button>}
            <span className="px-2 text-sm text-gray-500">{name}</span>
            <button onClick={onLogout} className={btn}><LogOut className="h-5 w-5" />Sign out</button>
            {win && <button onClick={() => win.quit()} className={`${btn} text-red-700 hover:bg-red-50`}><Power className="h-5 w-5" />Close app</button>}
          </div>
        </div>
        <button onClick={() => setOpen(false)} aria-label="Close the menu" className="absolute left-1/2 top-full flex h-8 w-20 -translate-x-1/2 touch-manipulation items-center justify-center rounded-b-2xl bg-gray-900 text-white shadow-lg"><ChevronUp className="h-5 w-5" /></button>
      </header>
    </div>
  );
}

/** Icon buttons for screens that keep their own header (the admin dashboard): full screen on/off, and in the desktop app minimize and close. */
export function WindowButtons() {
  const fs = useFullscreen(); const win = appWindow();
  const b = "rounded-lg p-2 text-gray-600 hover:bg-gray-100 active:bg-gray-200 touch-manipulation";
  return (
    <>
      {fs.can && <button onClick={fs.toggle} className={b} aria-label={fs.on ? "Exit full screen" : "Full screen"} title={fs.on ? "Exit full screen" : "Full screen"}>{fs.on ? <Minimize2 className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}</button>}
      {win && <button onClick={() => win.minimize()} className={b} aria-label="Minimize" title="Minimize"><Minus className="h-5 w-5" /></button>}
      {win && <button onClick={() => win.quit()} className={`${b} hover:bg-red-50 hover:text-red-700`} aria-label="Close app" title="Close app"><Power className="h-5 w-5" /></button>}
    </>
  );
}
