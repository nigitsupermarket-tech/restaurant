"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight, HelpCircle, X } from "lucide-react";
import { Button } from "@/components/ui";
import { useAuth } from "@/store/auth";
import { useGuide } from "@/store/guide";
import { Guide, GuideCtx, guideFor, isMuted, markSeen, readSeen, setMuted, shouldAutoStart, stepsFor, welcome } from "@/lib/guide/content";

type Rect = { top: number; left: number; width: number; height: number };
const PAD = 6;
const visible = (el: Element) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden"; };
/** The first on-screen element carrying this guide name (the sidebar exists twice: desktop and mobile). */
const find = (name?: string): HTMLElement | null => {
  if (!name) return null;
  return Array.from(document.querySelectorAll<HTMLElement>(`[data-guide="${name}"]`)).find(visible) ?? null;
};
const store = () => (typeof localStorage !== "undefined" ? localStorage : null);

export function GuideRoot() {
  const me = useAuth((s) => s.me);
  const path = usePathname();
  const req = useGuide((s) => s.request); const clear = useGuide((s) => s.clear);
  const [run, setRun] = useState<{ guide: Guide; steps: ReturnType<typeof stepsFor> } | null>(null);
  const [i, setI] = useState(0); const [dir, setDir] = useState<1 | -1>(1);
  const [rect, setRect] = useState<Rect | null>(null); const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const [never, setNever] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const ctx: GuideCtx | null = me ? { role: me.role, policy: me.policy } : null;

  const open = useCallback((g: Guide) => {
    if (!ctx) return;
    const steps = stepsFor(g, ctx);
    if (!steps.length) return;
    setNever(me ? isMuted(store() as any, me.id) : false);
    setI(0); setDir(1); setRect(null); setPos(null); setRun({ guide: g, steps });
  }, [me]); // eslint-disable-line react-hooks/exhaustive-deps

  const close = useCallback(() => {
    if (run && me && store()) { markSeen(store()!, me.id, run.guide); setMuted(store()!, me.id, never); }
    setRun(null);
  }, [run, me, never]);

  // Automatic start: the first time someone opens a page (and the very first time they use the app, the welcome).
  useEffect(() => {
    if (!me || !ctx || path.startsWith("/login") || !store()) return;
    const s = store()!;
    const asked = typeof location !== "undefined" && new URLSearchParams(location.search).get("tour") === "1";
    const t = setTimeout(() => {
      const seen = readSeen(s, me.id); const muted = isMuted(s, me.id);
      const page = guideFor(path, ctx);
      if (asked && page) { open(page); return; }
      if (shouldAutoStart(seen, welcome(), muted)) { open(welcome()); return; }
      if (page && shouldAutoStart(seen, page, muted)) open(page);
    }, 700);
    return () => clearTimeout(t);
  }, [path, me?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // A person pressed ? or "Start" in the Guide Centre.
  useEffect(() => {
    if (!req || !ctx) return;
    const g = req.route === "/welcome" ? welcome() : guideFor(req.route, ctx);
    clear();
    if (g) open(g);
  }, [req]); // eslint-disable-line react-hooks/exhaustive-deps

  const step = run?.steps[i];

  // Find the step's element; wait briefly for content that loads after the page; skip a step whose target is not on this screen.
  useEffect(() => {
    if (!run || !step) return;
    let alive = true; let tries = 0;
    const go = (n: number) => { if (n >= 0 && n < run.steps.length) setI(n); else if (n >= run.steps.length) close(); else setI(0); };
    const look = () => {
      if (!alive) return;
      if (!step.target) { setRect(null); return; }
      const el = find(step.target);
      if (el) { el.scrollIntoView({ block: "center", behavior: "auto" }); measure(el); return; }
      if (++tries < 8) setTimeout(look, 150); else go(i + dir);
    };
    look();
    return () => { alive = false; };
  }, [run, i]); // eslint-disable-line react-hooks/exhaustive-deps

  const measure = (el: HTMLElement | null) => {
    if (!el) return;
    const r = el.getBoundingClientRect(); const vw = window.innerWidth; const vh = window.innerHeight;
    const top = Math.max(r.top - PAD, 8), left = Math.max(r.left - PAD, 8);
    const bottom = Math.min(r.bottom + PAD, vh - 8), right = Math.min(r.right + PAD, vw - 8);
    setRect({ top, left, width: Math.max(right - left, 24), height: Math.max(bottom - top, 24) });
  };
  // keep the highlight on its element when the page scrolls or resizes
  useEffect(() => {
    if (!run || !step?.target) return;
    let raf = 0;
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => measure(find(step.target))); };
    window.addEventListener("resize", on); window.addEventListener("scroll", on, true);
    return () => { window.removeEventListener("resize", on); window.removeEventListener("scroll", on, true); cancelAnimationFrame(raf); };
  }, [run, i]); // eslint-disable-line react-hooks/exhaustive-deps

  // Place the card next to the highlight, always fully on screen.
  useLayoutEffect(() => {
    if (!run) return;
    const b = box.current; if (!b) return;
    const vw = window.innerWidth, vh = window.innerHeight; const w = b.offsetWidth, h = b.offsetHeight;
    if (!rect) { setPos({ top: Math.max((vh - h) / 2, 12), left: Math.max((vw - w) / 2, 12) }); return; }
    const below = vh - (rect.top + rect.height) - 12, above = rect.top - 12, right = vw - (rect.left + rect.width) - 12;
    let top: number, left = Math.min(Math.max(rect.left, 12), vw - w - 12);
    if (below >= h) top = rect.top + rect.height + 12;
    else if (above >= h) top = rect.top - h - 12;
    else if (right >= w) { top = Math.min(Math.max(rect.top, 12), vh - h - 12); left = rect.left + rect.width + 12; }
    else { top = vh - h - 16; left = Math.max((vw - w) / 2, 12); }   // target fills the screen: sit at the bottom
    setPos({ top, left });
  }, [run, i, rect]);

  const next = () => { setDir(1); if (run && i >= run.steps.length - 1) close(); else setI(i + 1); };
  const back = () => { setDir(-1); setI(Math.max(i - 1, 0)); };
  useEffect(() => {
    if (!run) return;
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") close(); else if (e.key === "ArrowRight" || e.key === "Enter") { e.preventDefault(); next(); } else if (e.key === "ArrowLeft") back(); };
    window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k);
  });
  useEffect(() => { if (run) box.current?.focus(); }, [run, i]);

  if (!run || !step) return null;
  const last = i === run.steps.length - 1;
  return (
    <div className="no-print fixed inset-0 z-[100]" aria-live="polite">
      <div className="absolute inset-0" />{/* blocks clicks on the page while the guide is open */}
      {rect ? <div className="pointer-events-none absolute rounded-xl ring-2 ring-brand-500 transition-all duration-200" style={{ top: rect.top, left: rect.left, width: rect.width, height: rect.height, boxShadow: "0 0 0 9999px rgba(15,23,42,0.55)" }} />
        : <div className="absolute inset-0 bg-ink/55" />}
      <div ref={box} role="dialog" aria-modal="true" aria-label={`${run.guide.title} guide`} tabIndex={-1}
        className="absolute w-[min(360px,calc(100vw-24px))] rounded-2xl border border-gray-100 bg-white p-4 shadow-2xl outline-none" style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999 }}>
        <div className="mb-1 flex items-start justify-between gap-2">
          <p className="label !text-brand-700">{run.guide.title} · {i + 1} of {run.steps.length}</p>
          <button onClick={close} aria-label="Close guide" className="-mr-1 -mt-1 rounded-lg p-1 text-gray-400 hover:bg-gray-100"><X className="h-4 w-4" /></button>
        </div>
        <h2 className="text-base font-bold text-gray-900">{step.title}</h2>
        <p className="mt-1 text-sm leading-relaxed text-gray-600">{step.body}</p>
        <div className="mt-3 flex items-center gap-1">{run.steps.map((s, k) => <span key={s.id} className={`h-1.5 rounded-full transition-all ${k === i ? "w-5 bg-brand-600" : "w-1.5 bg-gray-200"}`} />)}</div>
        <label className="mt-3 flex items-center gap-2 text-xs text-gray-500"><input type="checkbox" checked={never} onChange={(e) => setNever(e.target.checked)} />Don’t open guides automatically (the ? button still works)</label>
        <div className="mt-3 flex items-center justify-between">
          <button onClick={close} className="text-xs font-medium text-gray-500 hover:text-gray-800">Skip</button>
          <div className="flex gap-2">
            {i > 0 && <Button size="sm" variant="ghost" onClick={back}><ChevronLeft className="h-4 w-4" />Back</Button>}
            <Button size="sm" onClick={next}>{last ? "Done" : "Next"}{!last && <ChevronRight className="h-4 w-4" />}</Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/** The ? button in the header: this page's guide, or the Guide Centre when a page has none. */
export function HelpButton() {
  const me = useAuth((s) => s.me); const path = usePathname(); const ask = useGuide((s) => s.ask);
  if (!me) return null;
  const g = guideFor(path, { role: me.role, policy: me.policy });
  return (
    <button data-guide="help" onClick={() => ask(g ? g.route : "/welcome")} className="rounded-lg p-2 text-gray-500 hover:bg-gray-100" aria-label={g ? `Guide for ${g.title}` : "Getting around guide"} title={g ? `Guide: ${g.title}` : "Guide"}>
      <HelpCircle className="h-5 w-5" />
    </button>
  );
}
