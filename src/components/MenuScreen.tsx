"use client";
import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { ArrowUp, Search, X, Plus, Minus, LayoutGrid, List } from "lucide-react";
import { APP_MODE } from "@/lib/appMode";
import type { Lang, MenuData, Item } from "@/lib/types";
import { Credit } from "./Credit";
import { sectionsOf, visibleItems, label, blurb, price } from "@/lib/menu";
import { LogoMark } from "./Logo";
import { FlagIT, FlagUK } from "./Flags";

const FALLBACK_BG = "radial-gradient(1200px 600px at 20% 10%, #7c2d12 0%, transparent 55%), radial-gradient(900px 600px at 90% 80%, #14532d 0%, transparent 55%), #1c1917";

/**
 * The menu as the guest sees it: food photo under a dark layer, section tabs on top, group pills,
 * then the items with a dotted leader to the price. Scrolls inside its own box, with a button to go back up.
 * `qty` + `onAdd`/`onChange` turn it into the waiter's order-taking screen. `overlay` is drawn inside the screen.
 */
export function MenuScreen({ data, qty, onAdd, onChange, footer, overlay, bottomBar }: {
  data: MenuData; qty?: Record<string, number>; onAdd?: (i: Item) => void; onChange?: (i: Item, q: number) => void; footer?: ReactNode; overlay?: ReactNode; bottomBar?: ReactNode;
}) {
  const [lang, setLang] = useState<Lang>("en");
  useEffect(() => { try { const l = localStorage.getItem("rs_lang"); if (l === "it" || l === "en") setLang(l); } catch { /* ignore */ } }, []);
  // list or grid of cards: the desktop app starts on the grid, the web on the list; the choice is remembered on this device
  const [view, setView] = useState<"list" | "grid">(APP_MODE === "desktop" ? "grid" : "list");
  useEffect(() => { try { const v = localStorage.getItem("rs_view"); if (v === "list" || v === "grid") setView(v); } catch { /* ignore */ } }, []);
  const chooseView = (v: "list" | "grid") => { setView(v); try { localStorage.setItem("rs_view", v); } catch { /* ignore */ } };
  const pick = (l: Lang) => { setLang(l); try { localStorage.setItem("rs_lang", l); } catch { /* ignore */ } };

  const sections = useMemo(() => sectionsOf(data.categories), [data.categories]);
  const [secId, setSecId] = useState<string | null>(null); const [grpId, setGrpId] = useState<string | null>(null);
  const [q, setQ] = useState(""); const [searching, setSearching] = useState(false);
  const activeSec = sections.find((s) => s.section.id === secId) ?? sections[0];
  useEffect(() => { if (!secId && sections[0]) setSecId(sections[0].section.id); }, [sections, secId]);
  const items = useMemo(() => visibleItems(data.items, data.categories, { sectionId: activeSec?.section.id, groupId: grpId, q }), [data.items, data.categories, activeSec, grpId, q]);

  const scroller = useRef<HTMLDivElement>(null); const [showTop, setShowTop] = useState(false);
  const top = () => scroller.current?.scrollTo({ top: 0, behavior: "smooth" });
  const sym = data.site.currencySymbol || "₦";
  // items of a section, split by group when no pill is chosen so the guest still sees the headings
  const blocks = useMemo(() => {
    if (q || grpId || !activeSec || !activeSec.groups.length) return [{ id: "all", title: null as string | null, items }];
    const out: { id: string; title: string | null; items: Item[] }[] = activeSec.groups.map((g) => ({ id: g.id, title: label(g, lang), items: items.filter((i) => i.categoryId === g.id) })).filter((b) => b.items.length);
    const loose = items.filter((i) => i.categoryId === activeSec.section.id); if (loose.length) out.unshift({ id: "loose", title: null, items: loose });
    return out;
  }, [items, activeSec, grpId, q, lang]);

  return (
    <div className="relative h-full w-full overflow-hidden text-white" style={{ background: data.site.background ? `url(${data.site.background}) center/cover` : FALLBACK_BG }}>
      <div className="absolute inset-0 bg-black/[0.88]" />
      <div className="relative z-10 flex h-full flex-col">
        {/* top bar */}
        <div className="relative z-20 shrink-0 border-b border-white/15 bg-white/[0.08] px-5 pb-3 pt-4 shadow-[0_8px_24px_rgba(0,0,0,0.35)] backdrop-blur-2xl backdrop-saturate-150">
          <div className="flex items-center justify-between gap-3">
            <LogoMark site={data.site} light size={34} />
            <div className="flex items-center gap-3">
              {onAdd && (
                <div className="flex rounded-full bg-white/10 p-0.5" role="group" aria-label="Show as">
                  <button onClick={() => chooseView("grid")} aria-label="Grid of cards" aria-pressed={view === "grid"} className={`touch-manipulation rounded-full p-2 ${view === "grid" ? "bg-white text-gray-900" : "text-white/70 hover:text-white"}`}><LayoutGrid className="h-5 w-5" /></button>
                  <button onClick={() => chooseView("list")} aria-label="List" aria-pressed={view === "list"} className={`touch-manipulation rounded-full p-2 ${view === "list" ? "bg-white text-gray-900" : "text-white/70 hover:text-white"}`}><List className="h-5 w-5" /></button>
                </div>
              )}
              <button onClick={() => { setSearching((v) => !v); if (searching) setQ(""); }} aria-label="Search" className="rounded-full p-2 text-white/80 hover:bg-white/10 hover:text-white">{searching ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}</button>
              <div className="flex items-center gap-1.5">
                <button onClick={() => pick("en")} aria-label="English" aria-pressed={lang === "en"} className={`h-5 w-7 overflow-hidden rounded-[3px] ring-offset-1 ring-offset-black transition ${lang === "en" ? "ring-2 ring-white" : "opacity-50 hover:opacity-90"}`}><FlagUK /></button>
                <button onClick={() => pick("it")} aria-label="Italiano" aria-pressed={lang === "it"} className={`h-5 w-7 overflow-hidden rounded-[3px] ring-offset-1 ring-offset-black transition ${lang === "it" ? "ring-2 ring-white" : "opacity-50 hover:opacity-90"}`}><FlagIT /></button>
              </div>
            </div>
          </div>
          {searching && <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={lang === "it" ? "Cerca nel menu…" : "Search the menu…"} className="mt-3 w-full rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm text-white placeholder-white/50 outline-none focus:border-white/50" />}
          {/* section tabs */}
          <nav className="mt-3 flex flex-wrap justify-center gap-x-6 gap-y-2" aria-label="Menu sections">
            {sections.map((s) => { const on = s.section.id === activeSec?.section.id && !q; return (
              <button key={s.section.id} onClick={() => { setSecId(s.section.id); setGrpId(null); setQ(""); setSearching(false); top(); }} aria-current={on ? "true" : undefined}
                className={`font-menu shrink-0 border-b-[3px] pb-1.5 text-[22px] font-bold uppercase leading-none tracking-wide transition ${on ? "border-white text-white" : "border-transparent text-white/55 hover:text-white/85"}`}>{label(s.section, lang)}</button>
            ); })}
          </nav>
          {/* group pills */}
          {!q && activeSec && activeSec.groups.length > 0 && (
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <Pill on={!grpId} onClick={() => setGrpId(null)}>{lang === "it" ? "Tutti" : "All"}</Pill>
              {activeSec.groups.map((g) => <Pill key={g.id} on={grpId === g.id} onClick={() => { setGrpId(g.id); top(); }}>{label(g, lang)}</Pill>)}
            </div>
          )}
        </div>

        {/* items: the only part that scrolls */}
        <div ref={scroller} onScroll={(e) => setShowTop((e.target as HTMLElement).scrollTop > 320)} className="menu-scroll min-h-0 flex-1 touch-pan-y overflow-y-auto overscroll-contain" style={{ WebkitOverflowScrolling: "touch" }}>
        <div className="px-5 pb-8 pt-3">
          {!sections.length && <p className="py-20 text-center text-white/60">{lang === "it" ? "Il menu arriverà presto." : "The menu is coming soon."}</p>}
          {sections.length > 0 && !items.length && <p className="py-16 text-center text-white/60">{q ? (lang === "it" ? "Nessun risultato." : "Nothing found.") : (lang === "it" ? "Nessun piatto qui." : "No items here yet.")}</p>}
          {blocks.map((b) => (
            <section key={b.id} className="mb-4">
              {b.title && <h2 className="font-menu mb-3 mt-5 text-[19px] font-semibold uppercase tracking-[0.15em] text-white/70">{b.title}</h2>}
              {onAdd && view === "grid"
                ? <ul className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">{b.items.map((i) => <Card key={i.id} item={i} lang={lang} sym={sym} n={qty?.[i.id] ?? 0} onAdd={onAdd} onChange={onChange} />)}</ul>
                : <ul className="space-y-6">{b.items.map((i) => <Row key={i.id} item={i} lang={lang} sym={sym} n={qty?.[i.id] ?? 0} onAdd={onAdd} onChange={onChange} />)}</ul>}
            </section>
          ))}
          {footer}
          <Credit className="text-white" />
        </div>
        </div>
      </div>

      {showTop && <button onClick={top} aria-label="Back to top" className="absolute bottom-5 right-5 z-20 flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-gray-900 shadow-lg transition hover:bg-white" style={{ bottom: bottomBar ? 84 : 20 }}><ArrowUp className="h-5 w-5" /></button>}
      {bottomBar && <div className="absolute inset-x-0 bottom-0 z-20">{bottomBar}</div>}
      {overlay}
    </div>
  );
}

const Pill = ({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) => (
  <button onClick={onClick} aria-pressed={on} className={`font-menu shrink-0 rounded-full border px-4 py-1 text-[15px] font-semibold uppercase tracking-wide transition ${on ? "border-white bg-white text-gray-900" : "border-white/40 text-white/80 hover:border-white/80"}`}>{children}</button>
);

function Row({ item, lang, sym, n, onAdd, onChange }: { item: Item; lang: Lang; sym: string; n: number; onAdd?: (i: Item) => void; onChange?: (i: Item, q: number) => void }) {
  const ordering = !!onAdd;
  // a line with no price is information (e.g. "7,5% VAT and 5% service charge"), not a dish: heading + text, nothing to add
  if (!(item.price > 0)) return (
    <li className="rounded-lg border border-white/15 bg-white/5 px-4 py-3">
      <h3 className="font-menu text-[18px] font-bold uppercase leading-tight tracking-wide text-white/90">{label(item, lang)}</h3>
      {blurb(item, lang) && <p className="mt-1 text-[13px] leading-snug text-white/65">{blurb(item, lang)}</p>}
    </li>
  );
  const body = (
    <>
      {item.image
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={item.image} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-lg object-cover" />
        : null}
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline gap-2">
          <h3 className="font-menu text-[20px] font-bold uppercase leading-tight tracking-wide">{label(item, lang)}</h3>
          <span className="mb-1 min-w-4 flex-1 border-b-2 border-dotted border-white/35" aria-hidden />
          <span className="font-menu num shrink-0 text-[20px] font-semibold">{price(item.price, sym)}</span>
        </div>
        {blurb(item, lang) && <p className="mt-1 text-[13px] leading-snug text-white/65">{blurb(item, lang)}</p>}
        {item.allergens?.length > 0 && <p className="mt-1 text-[11px] uppercase tracking-wider text-white/40">{item.allergens.join(" · ")}</p>}
      </div>
    </>
  );
  if (!ordering) return <li className="flex items-start gap-3">{body}</li>;
  return (
    <li className="flex items-start gap-3">
      <button onClick={() => onAdd!(item)} className="flex min-w-0 flex-1 items-start gap-3 text-left active:opacity-70" aria-label={`Add ${item.name}`}>{body}</button>
      <div className="flex shrink-0 items-center gap-1 self-center">
        {n > 0 && <button onClick={() => onChange?.(item, n - 1)} aria-label="Less" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"><Minus className="h-4 w-4" /></button>}
        {n > 0 && <span className="num w-6 text-center text-base font-bold">{n}</span>}
        <button onClick={() => onAdd!(item)} aria-label="Add" className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 hover:bg-brand-500"><Plus className="h-5 w-5" /></button>
      </div>
    </li>
  );
}

/** A product as a card for the grid: photo, name, description, price and a big touch-friendly add / minus / plus. The whole card adds one when tapped. */
function Card({ item, lang, sym, n, onAdd, onChange }: { item: Item; lang: Lang; sym: string; n: number; onAdd: (i: Item) => void; onChange?: (i: Item, q: number) => void }) {
  if (!(item.price > 0)) return (
    <li className="col-span-full rounded-lg border border-white/15 bg-white/5 px-4 py-3">
      <h3 className="font-menu text-[18px] font-bold uppercase leading-tight tracking-wide text-white/90">{label(item, lang)}</h3>
      {blurb(item, lang) && <p className="mt-1 text-[13px] leading-snug text-white/65">{blurb(item, lang)}</p>}
    </li>
  );
  return (
    <li className={`flex flex-col overflow-hidden rounded-2xl border bg-white/[0.07] transition ${n > 0 ? "border-brand-500 ring-1 ring-brand-500" : "border-white/15"}`}>
      <button onClick={() => onAdd(item)} aria-label={`Add ${item.name}`} className="flex flex-1 touch-manipulation select-none flex-col text-left transition active:scale-[0.98] active:opacity-80">
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-white/10">
          {item.image
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={item.image} alt="" loading="lazy" draggable={false} className="h-full w-full object-cover" />
            : <div className="flex h-full w-full items-center justify-center font-menu text-5xl font-bold text-white/25">{label(item, lang).charAt(0)}</div>}
          {n > 0 && <span className="num absolute right-2 top-2 flex h-8 min-w-8 items-center justify-center rounded-full bg-brand-600 px-2 text-sm font-bold shadow">{n}</span>}
        </div>
        <div className="flex flex-1 flex-col p-3">
          <h3 className="font-menu line-clamp-2 text-[17px] font-bold uppercase leading-tight tracking-wide">{label(item, lang)}</h3>
          {blurb(item, lang) && <p className="mt-1 line-clamp-2 text-[12px] leading-snug text-white/60">{blurb(item, lang)}</p>}
          {item.allergens?.length > 0 && <p className="mt-1 line-clamp-1 text-[10px] uppercase tracking-wider text-white/40">{item.allergens.join(" · ")}</p>}
          <p className="font-menu num mt-auto pt-2 text-[20px] font-semibold">{price(item.price, sym)}</p>
        </div>
      </button>
      <div className="px-3 pb-3">
        {n > 0 ? (
          <div className="flex items-center justify-between gap-2">
            <button onClick={() => onChange?.(item, n - 1)} aria-label="Less" className="flex h-11 w-11 touch-manipulation items-center justify-center rounded-full bg-white/15 active:bg-white/30"><Minus className="h-5 w-5" /></button>
            <span className="num text-lg font-bold">{n}</span>
            <button onClick={() => onAdd(item)} aria-label="More" className="flex h-11 w-11 touch-manipulation items-center justify-center rounded-full bg-brand-600 active:bg-brand-500"><Plus className="h-5 w-5" /></button>
          </div>
        ) : (
          <button onClick={() => onAdd(item)} className="flex h-11 w-full touch-manipulation items-center justify-center gap-1.5 rounded-full bg-brand-600 text-sm font-bold active:bg-brand-500"><Plus className="h-5 w-5" />Add</button>
        )}
      </div>
    </li>
  );
}
