"use client";
import { ReactNode, useEffect, useState } from "react";
import { NATIVE_APP } from "@/lib/appMode";

export type Device = "tablet" | "phone";

/** true = a desktop with a mouse (show the device frame); false = a real tablet/phone (no frame); null = not known yet. */
export function useFramed(): boolean | null {
  const [f, setF] = useState<boolean | null>(null);
  useEffect(() => {
    if (NATIVE_APP) { setF(false); return; } // the tablet and desktop apps always fill the screen
    const m = window.matchMedia("(min-width: 1024px) and (pointer: fine)");
    const u = () => setF(m.matches); u();
    m.addEventListener("change", u); return () => m.removeEventListener("change", u);
  }, []);
  return f;
}

/** A tablet or phone body around the screen. Height follows the window so it never needs page scrolling. */
export function DeviceFrame({ kind, children }: { kind: Device; children: ReactNode }) {
  const tablet = kind === "tablet";
  return (
    <div className={`relative mx-auto bg-neutral-900 shadow-[0_30px_80px_-20px_rgba(0,0,0,.55)] ${tablet ? "w-[860px] max-w-full rounded-[34px] p-[14px]" : "w-[392px] rounded-[46px] p-[11px]"}`}
      style={{ height: tablet ? "min(calc(100vh - 110px), 1100px)" : "min(calc(100vh - 110px), 820px)" }} data-device={kind}>
      {!tablet && <div className="absolute left-1/2 top-[11px] z-30 h-5 w-28 -translate-x-1/2 rounded-b-2xl bg-neutral-900" aria-hidden />}
      {tablet && <div className="absolute left-1/2 top-[5px] z-30 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-neutral-700" aria-hidden />}
      <div className={`relative h-full w-full overflow-hidden bg-black ${tablet ? "rounded-[22px]" : "rounded-[36px]"}`}>{children}</div>
    </div>
  );
}
