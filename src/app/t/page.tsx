"use client";
import { Suspense, useCallback, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import axios from "axios";
import { ClipboardList, ShoppingBag, X, Minus, Plus, Send, CheckCircle2 } from "lucide-react";
import { API_URL, rs } from "@/lib/api";
import { friendlyError } from "@/lib/errors";
import { addToCart, setQty, cartCount, cartTotal, nairaText, type CartLine } from "@/lib/menu";
import { GUEST_STATUS, looksLikeToken, splitOrders } from "@/lib/guest";
import { logoFor } from "@/lib/brand";
import { useMenu } from "@/lib/useMenu";
import { usePoll } from "@/lib/usePoll";
import type { Item, Line } from "@/lib/types";
import { MenuScreen } from "@/components/MenuScreen";
import { Spinner } from "@/components/ui";

/** What the server tells a guest about an order: no names, no phone numbers. */
interface GuestOrder { number: string; status: string; items: Line[]; total: number; createdAt: string }
const input = "w-full rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-sm text-white placeholder-white/40 outline-none focus:border-white/60";
const TONE: Record<string, string> = { NOT_ATTENDED: "bg-red-500/80", ATTENDING: "bg-amber-500/90", READY: "bg-green-600", SERVED: "bg-white/20", CANCELLED: "bg-white/20" };

/** The page behind the customer QR code: the menu of the restaurant with an order button, for ONE table. No sign-in. */
function GuestTable() {
  const k = useSearchParams().get("k");
  const valid = looksLikeToken(k);
  const { data, loading, site } = useMenu();
  const [tableName, setTableName] = useState<string | null>(null); const [bad, setBad] = useState(valid ? "" : "This QR code is not valid. Please ask your waiter.");
  const [orders, setOrders] = useState<GuestOrder[]>([]);
  const [cart, setCart] = useState<CartLine[]>([]); const [sheet, setSheet] = useState<null | "cart" | "orders">(null);
  const [name, setName] = useState(""); const [note, setNote] = useState(""); const [sending, setSending] = useState(false); const [err, setErr] = useState(""); const [sent, setSent] = useState<string | null>(null);

  const base = `${API_URL}${rs(`/public/table/${encodeURIComponent(k ?? "")}`)}`;
  const refresh = useCallback(async () => {
    try { const r = await axios.get(base, { timeout: 20000 }); setTableName(r.data.data.table.name); setOrders(r.data.data.orders); setBad(""); }
    catch (e: any) { if (e?.response?.status === 404 || e?.response?.status === 400) setBad(friendlyError(e)); /* a network blip keeps the last list */ }
  }, [base]);
  usePoll(refresh, 8000, valid);

  const qty = useMemo(() => Object.fromEntries(cart.map((l) => [l.itemId, l.qty])), [cart]);
  const add = (i: Item) => { if (i.price > 0) setCart((c) => addToCart(c, i)); };
  const change = (i: Item, q: number) => setCart((c) => { const x = c.findIndex((l) => l.itemId === i.id && !l.note); return x < 0 ? c : setQty(c, x, q); });
  const total = cartTotal(cart), count = cartCount(cart); const sym = site.currencySymbol;
  const { open, done } = useMemo(() => splitOrders(orders), [orders]);

  const send = async () => {
    setSending(true); setErr("");
    try {
      const r = await axios.post(`${base}/orders`, { customerName: name, note, items: cart.map((l) => ({ itemId: l.itemId, qty: l.qty, ...(l.note ? { note: l.note } : {}) })) }, { timeout: 30000 });
      setSent(r.data.data.number); setCart([]); setNote(""); setSheet("orders"); await refresh();
    } catch (e) { setErr(friendlyError(e)); } finally { setSending(false); }
  };

  if (bad) return <div className="flex min-h-[100dvh] items-center justify-center bg-neutral-900 p-8 text-center text-white"><p className="max-w-xs text-lg">{bad}</p></div>;
  if (loading && !data) return <div className="min-h-[100dvh] bg-neutral-900"><Spinner /></div>;
  if (!data) return <div className="flex min-h-[100dvh] items-center justify-center bg-neutral-900 p-8 text-center text-white">The menu could not be loaded. Please try again in a moment.</div>;

  const bottomBar = (
    <div className="flex items-center gap-2 border-t border-white/15 bg-black/90 p-3 backdrop-blur">
      <button onClick={() => { setSent(null); setSheet("orders"); }} className="relative flex h-12 items-center gap-2 rounded-xl bg-white/10 px-4 text-sm font-semibold hover:bg-white/20"><ClipboardList className="h-5 w-5" />My orders{open.length > 0 && <span className="rounded-full bg-amber-500 px-2 text-xs font-bold">{open.length}</span>}</button>
      <button disabled={!count} onClick={() => { setErr(""); setSheet("cart"); }} className="flex h-12 flex-1 items-center justify-between gap-2 rounded-xl bg-brand-600 px-4 text-sm font-bold text-white transition hover:bg-brand-500 disabled:opacity-40">
        <span className="flex items-center gap-2"><ShoppingBag className="h-5 w-5" />{count ? `${count} item${count > 1 ? "s" : ""} — review order` : "Tap + to order"}</span>{count > 0 && <span className="num">{nairaText(total, sym)}</span>}</button>
    </div>
  );
  const overlay = sheet && (
    <div className="absolute inset-0 z-30 flex flex-col justify-end bg-black/60" onMouseDown={(e) => e.target === e.currentTarget && setSheet(null)}>
      <div className="max-h-[92%] overflow-y-auto rounded-t-3xl bg-neutral-900 p-5 text-white">
        <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-bold">{sheet === "cart" ? `Your order · ${tableName ?? ""}` : `Orders at ${tableName ?? "your table"}`}</h2>
          <button onClick={() => setSheet(null)} aria-label="Close" className="rounded-full p-1.5 hover:bg-white/10"><X className="h-5 w-5" /></button></div>
        {sheet === "cart" ? (
          <>
            <ul className="divide-y divide-white/10">
              {cart.map((l, i) => (
                <li key={l.itemId + i} className="py-3">
                  <div className="flex items-center justify-between gap-3"><span className="font-semibold">{l.name}</span><span className="num text-white/70">{nairaText(l.qty * l.price, sym)}</span></div>
                  <div className="mt-2 flex items-center gap-2">
                    <button onClick={() => setCart((c) => setQty(c, i, l.qty - 1))} aria-label="Less" className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15"><Minus className="h-4 w-4" /></button>
                    <span className="num w-6 text-center font-bold">{l.qty}</span>
                    <button onClick={() => setCart((c) => setQty(c, i, l.qty + 1))} aria-label="More" className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15"><Plus className="h-4 w-4" /></button>
                    <input value={l.note ?? ""} maxLength={200} onChange={(e) => setCart((c) => c.map((x, j) => (j === i ? { ...x, note: e.target.value || undefined } : x)))} placeholder="Note (no onions…)" className={`${input} !py-1.5 text-xs`} />
                  </div>
                </li>
              ))}
            </ul>
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Your name (optional)" className={`${input} mt-4`} />
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={2} placeholder="Anything else for the kitchen?" className={`${input} mt-3`} />
            <p className="mt-3 text-xs text-white/50">7,5% VAT and 5% service charge are added to the bill. You pay your waiter as usual.</p>
            {err && <p role="alert" className="mt-3 rounded-lg bg-red-500/20 px-3 py-2 text-sm text-red-200">{err}</p>}
            <div className="mt-4 flex items-center justify-between"><span className="num text-lg font-bold">{nairaText(total, sym)}</span>
              <button disabled={!cart.length || sending} onClick={send} className="flex items-center gap-2 rounded-xl bg-brand-600 px-6 py-3 text-sm font-bold hover:bg-brand-500 disabled:opacity-50"><Send className="h-4 w-4" />{sending ? "Sending…" : "Send order"}</button></div>
          </>
        ) : (
          <>
            {sent && <p className="mb-3 flex items-center gap-2 rounded-xl bg-green-600/25 px-3 py-2.5 text-sm font-semibold text-green-100"><CheckCircle2 className="h-5 w-5" />Order {sent} sent. A waiter will confirm it.</p>}
            {!orders.length && <p className="py-6 text-center text-white/60">No orders at this table yet.</p>}
            <ul className="space-y-3">
              {[...open, ...done].map((o) => (
                <li key={o.number} className="rounded-2xl bg-white/10 p-4">
                  <div className="flex items-center justify-between gap-2"><span className="text-sm font-bold">{o.number}</span><span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${TONE[o.status] ?? "bg-white/20"}`}>{GUEST_STATUS[o.status] ?? o.status}</span></div>
                  <ul className="mt-2 text-sm text-white/85">{o.items.map((l, i) => <li key={i}><span className="num mr-1.5 font-bold">{l.qty}×</span>{l.name}{l.note ? <span className="text-white/50"> — {l.note}</span> : null}</li>)}</ul>
                  <p className="num mt-2 text-right text-sm font-bold">{nairaText(o.total, sym)}</p>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-center text-xs text-white/40">This list updates by itself.</p>
          </>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-[100dvh] flex-col bg-black">
      <div className="flex items-center justify-center gap-2.5 bg-black px-4 py-2 text-xs font-semibold uppercase tracking-widest text-white/70">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={logoFor(site, true)} alt={site.name} className="h-7 w-auto object-contain" /><span>You are at <span className="text-white">{tableName ?? "…"}</span></span></div>
      <div className="min-h-0 flex-1"><MenuScreen data={data} qty={qty} onAdd={add} onChange={change} bottomBar={bottomBar} overlay={overlay} /></div>
    </div>
  );
}

export default function Page() { return <Suspense><GuestTable /></Suspense>; }
