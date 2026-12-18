"use client";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { APP_MODE, goTo } from "@/lib/appMode";
import { ArrowLeft, ClipboardList, ShoppingBag, Tablet, Smartphone, X, Minus, Plus, Send, Printer } from "lucide-react";
import { get, patch, post, rs, MASTER_TTL } from "@/lib/api";
import { friendlyError } from "@/lib/errors";
import { addToCart, setQty, cartCount, cartTotal, nairaText, type CartLine } from "@/lib/menu";
import { useMenu } from "@/lib/useMenu";
import { usePoll } from "@/lib/usePoll";
import { STATION_LABEL, sentTo, stationOf } from "@/lib/stations";
import { canPrintDirect, loadPrinters, printOrder, slipOptions } from "@/lib/printBridge";
import type { Item, Order } from "@/lib/types";
import { useAuth } from "@/store/auth";
import { toast } from "@/store/toast";
import { Guard } from "@/components/Guard";
import { DeviceFrame, useFramed, type Device } from "@/components/DeviceFrame";
import { MenuScreen } from "@/components/MenuScreen";
import { OrdersPanel } from "@/components/OrdersPanel";
import { Button, Spinner } from "@/components/ui";

const input = "w-full rounded-xl border border-white/20 bg-white/10 px-3.5 py-2.5 text-sm text-white placeholder-white/40 outline-none focus:border-white/60";

function TableOrder() {
  const id = useSearchParams().get("id") ?? ""; const router = useRouter(); const { me } = useAuth();
  const { data, loading, reload, site } = useMenu(); const framed = useFramed(); const [device, setDevice] = useState<Device>("tablet");
  const [table, setTable] = useState<{ id: string; name: string } | null>(null); const [bad, setBad] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]); const [sheet, setSheet] = useState<null | "order" | "open" | "sent">(null);
  // tablet / desktop app: after Send the waiter prints the kitchen and bar slips from here
  const [direct, setDirect] = useState(false); const [sent, setSent] = useState<Order[]>([]); const [printed, setPrinted] = useState<Record<string, boolean>>({}); const [printing, setPrinting] = useState<string | null>(null);
  useEffect(() => { setDirect(canPrintDirect()); }, []);
  const [who, setWho] = useState<"guest" | "customer">("guest"); const [customer, setCustomer] = useState(""); const [phone, setPhone] = useState(""); const [note, setNote] = useState(""); const [sending, setSending] = useState(false);
  const [open, setOpen] = useState<Order[]>([]);

  useEffect(() => { reload(); /* the waiter should always order from the freshest menu */ // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { (async () => { try { const t = await get<any[]>(rs("/tables"), undefined, { ttl: MASTER_TTL }); const f = t.find((x) => x.id === id); f ? setTable({ id: f.id, name: f.name }) : setBad("This table was not found."); } catch (e) { setBad(friendlyError(e)); } })(); }, [id]);
  const loadOpen = useCallback(async () => { try { setOpen(await get<Order[]>(rs("/orders"), { tableId: id, active: 1 })); } catch { /* shown on next poll */ } }, [id]);
  usePoll(loadOpen, 10000, !!id);

  const qty = useMemo(() => Object.fromEntries(cart.map((l) => [l.itemId, l.qty])), [cart]);
  const add = (i: Item) => setCart((c) => addToCart(c, i));
  const change = (i: Item, q: number) => setCart((c) => { const k = c.findIndex((l) => l.itemId === i.id && !l.note); return k < 0 ? c : setQty(c, k, q); });
  const total = cartTotal(cart), count = cartCount(cart); const sym = site.currencySymbol;

  const send = async () => {
    setSending(true);
    try {
      const made = await post<{ tickets?: Order[] }>(rs("/orders"), { tableId: id, customerName: who === "guest" ? "Guest" : customer.trim() || "Guest", customerPhone: who === "customer" ? phone.trim() : "", note, items: cart.map((l) => ({ itemId: l.itemId, qty: l.qty, ...(l.note ? { note: l.note } : {}) })) });
      toast.ok(`Sent to the ${sentTo(made.tickets ?? []).toLowerCase()}`); // food → kitchen, drinks → bar
      setCart([]); setWho("guest"); setCustomer(""); setPhone(""); setNote("");
      if (direct && made.tickets?.length) { setSent(made.tickets); setPrinted({}); setSheet("sent"); }   // the app prints from the next sheet
      else { setSheet(null); goTo(router, "/floor/"); }                                                    // the website: each station's screen prints its own slip
    } catch (e) { toast.err(friendlyError(e)); } finally { setSending(false); }
  };
  const printOne = async (t: Order) => {
    setPrinting(t.id);
    try { await printOrder(t, slipOptions(site), await loadPrinters()); setPrinted((m) => ({ ...m, [t.id]: true })); }
    catch (e) { toast.err(friendlyError(e)); } finally { setPrinting(null); }
  };
  const printAll = async () => { for (const t of sent) { if (!printed[t.id]) await printOne(t); } };
  const onPrint = async (o: Order) => { try { await printOrder(o, slipOptions(site), await loadPrinters()); await loadOpen(); } catch (e) { toast.err(friendlyError(e)); } };
  const onStatus = async (o: Order, to: string, reason?: string) => { try { await patch(rs(`/orders/${o.id}/status`), { status: to, ...(reason && { reason }) }); await loadOpen(); } catch (e) { toast.err(friendlyError(e)); await loadOpen(); } };

  const bottomBar = (
    <div className="flex items-center gap-2 border-t border-white/15 bg-black/90 p-3 backdrop-blur">
      <button onClick={() => setSheet("open")} className="relative flex h-12 items-center gap-2 rounded-xl bg-white/10 px-4 text-sm font-semibold hover:bg-white/20"><ClipboardList className="h-5 w-5" />Open orders{open.length > 0 && <span className="rounded-full bg-gold-500 px-2 text-xs font-bold">{open.length}</span>}</button>
      <button disabled={!count} onClick={() => setSheet("order")} className="flex h-12 flex-1 items-center justify-between gap-2 rounded-xl bg-brand-600 px-4 text-sm font-bold text-white transition hover:bg-brand-500 disabled:opacity-40">
        <span className="flex items-center gap-2"><ShoppingBag className="h-5 w-5" />{count ? `${count} item${count > 1 ? "s" : ""}` : "Tap a dish to add it"}</span>{count > 0 && <span className="num">{nairaText(total, sym)}</span>}</button>
    </div>
  );
  const overlay = sheet && (
    <div className="absolute inset-0 z-30 flex flex-col justify-end bg-black/60 md:items-center md:justify-center md:p-8" onMouseDown={(e) => e.target === e.currentTarget && setSheet(null)}>
      {/* a bottom sheet on a phone; on a desktop or large tablet a centred card with margins all round, not the whole screen */}
      <div className="max-h-[90%] overflow-y-auto rounded-t-3xl bg-neutral-900 p-5 text-white md:max-h-full md:w-full md:max-w-2xl md:rounded-3xl md:border md:border-white/10 md:p-6 md:shadow-2xl">
        <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-bold">{sheet === "order" ? `New order · ${table?.name ?? ""}` : sheet === "sent" ? `Order sent · ${table?.name ?? ""}` : `Open orders · ${table?.name ?? ""}`}</h2>
          <button onClick={() => { const wasSent = sheet === "sent"; setSheet(null); if (wasSent) goTo(router, "/floor/"); }} aria-label="Close" className="rounded-full p-1.5 hover:bg-white/10"><X className="h-5 w-5" /></button></div>
        {sheet === "sent" ? (
          <>
            <p className="mb-3 text-sm text-white/70">The order is saved. Print the slip for each station:</p>
            <ul className="space-y-2">
              {sent.map((t) => (
                <li key={t.id} className="flex items-center justify-between gap-3 rounded-xl bg-white/10 p-3">
                  <div className="min-w-0"><p className="font-bold">{STATION_LABEL[stationOf(t)]} <span className="text-xs font-normal text-white/60">· {t.number}</span></p>
                    <p className="truncate text-xs text-white/70">{t.items.map((l) => `${l.qty}× ${l.name}`).join(", ")}</p></div>
                  <button disabled={!!printing} onClick={() => printOne(t)} className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-bold text-white hover:bg-brand-500 disabled:opacity-50"><Printer className="h-4 w-4" />{printing === t.id ? "Printing…" : printed[t.id] ? "Print again" : "Print"}</button>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex items-center justify-between gap-2">
              {sent.length > 1 ? <button disabled={!!printing || sent.every((t) => printed[t.id])} onClick={printAll} className="h-11 rounded-xl bg-white/15 px-4 text-sm font-semibold hover:bg-white/25 disabled:opacity-40">Print all</button> : <span />}
              <button onClick={() => { setSheet(null); goTo(router, "/floor/"); }} className="h-11 rounded-xl bg-white px-6 text-sm font-bold text-black hover:bg-white/90">Done</button>
            </div>
          </>
        ) : sheet === "open" ? <div className="text-ink"><OrdersPanel orders={open} role={me?.role ?? ""} onStatus={onStatus} onPrint={direct ? onPrint : undefined} sym={sym} /></div> : (
          <>
            <ul className="divide-y divide-white/10">
              {cart.map((l, k) => (
                <li key={l.itemId + k} className="py-3">
                  <div className="flex items-center justify-between gap-3"><span className="font-semibold">{l.name}</span><span className="num text-white/70">{nairaText(l.qty * l.price, sym)}</span></div>
                  <div className="mt-2 flex items-center gap-2">
                    <button onClick={() => setCart((c) => setQty(c, k, l.qty - 1))} aria-label="Less" className="flex h-11 w-11 touch-manipulation items-center justify-center rounded-full bg-white/15 active:bg-white/30"><Minus className="h-4 w-4" /></button>
                    <span className="num w-6 text-center font-bold">{l.qty}</span>
                    <button onClick={() => setCart((c) => setQty(c, k, l.qty + 1))} aria-label="More" className="flex h-11 w-11 touch-manipulation items-center justify-center rounded-full bg-white/15 active:bg-white/30"><Plus className="h-4 w-4" /></button>
                    <input value={l.note ?? ""} maxLength={200} onChange={(e) => setCart((c) => c.map((x, j) => (j === k ? { ...x, note: e.target.value || undefined } : x)))} placeholder="Note for this dish (no onions…)" className={`${input} !py-1.5 text-xs`} />
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-4">
              <div className="flex rounded-xl bg-white/10 p-1" role="group" aria-label="Who is ordering">
                {([["guest", "Guest"], ["customer", "Customer details"]] as const).map(([k, t]) => <button key={k} type="button" onClick={() => setWho(k)} aria-pressed={who === k} className={`h-11 flex-1 touch-manipulation rounded-lg text-sm font-bold transition ${who === k ? "bg-white text-black" : "text-white/70 hover:text-white"}`}>{t}</button>)}
              </div>
              {who === "customer" && (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <input value={customer} onChange={(e) => setCustomer(e.target.value)} maxLength={80} placeholder="Customer name (optional)" className={input} />
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} inputMode="tel" placeholder="Phone (optional)" className={input} />
                </div>
              )}
              {who === "guest" && <p className="mt-2 text-xs text-white/50">The order goes down as a general guest. Pick &ldquo;Customer details&rdquo; to add a name or phone.</p>}
            </div>
            <textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} rows={2} placeholder="Note for the kitchen / bar (whole order)" className={`${input} mt-3`} />
            <div className="mt-4 flex items-center justify-between"><span className="text-lg font-bold num">{nairaText(total, sym)}</span>
              <Button loading={sending} disabled={!cart.length} onClick={send} className="!px-6"><Send className="h-4 w-4" />Send order</Button></div>
          </>
        )}
      </div>
    </div>
  );

  const screen = data ? <MenuScreen data={data} qty={qty} onAdd={add} onChange={change} bottomBar={bottomBar} overlay={overlay} /> : null;
  const toggle = framed ? (
    <div className="flex rounded-full bg-gray-100 p-1" role="group" aria-label="Preview device">
      {([["tablet", Tablet], ["phone", Smartphone]] as const).map(([k, Icon]) => <button key={k} onClick={() => setDevice(k)} aria-pressed={device === k} aria-label={k} className={`rounded-full p-1.5 ${device === k ? "bg-white shadow" : "text-gray-500"}`}><Icon className="h-4 w-4" /></button>)}
    </div>) : null;
  void toggle; void site;
  if (bad) return <div className="p-8 text-center"><p className="mb-3">{bad}</p><Link href="/floor/" className="font-semibold text-brand-700 underline">Back to tables</Link></div>;
  if (loading && !data) return <Spinner />;
  if (!data) return <div className="p-8 text-center">The menu could not be loaded.</div>;
  return framed
    ? <div className="flex min-h-screen flex-col items-center gap-3 bg-neutral-100 px-4 py-4"><div className="flex w-full max-w-[860px] items-center justify-between"><TableHeader name={table?.name} />{toggle}</div><DeviceFrame kind={device}>{screen}</DeviceFrame></div>
    : <div className="flex h-dvh flex-col"><div className="bg-white px-3 py-2"><TableHeader name={table?.name} /></div><div className="min-h-0 flex-1">{screen}</div></div>;
}
const TableHeader = ({ name }: { name?: string }) => <div className="flex items-center gap-3"><Link href="/floor/" onClick={(e) => { if (APP_MODE === "desktop") { e.preventDefault(); location.assign("/floor/"); } }} className="flex items-center gap-1 text-sm font-semibold text-gray-600 hover:text-brand-700"><ArrowLeft className="h-4 w-4" />Tables</Link><span className="text-lg font-bold">{name ?? "…"}</span></div>;

export default function Page() { return <Guard need="canTakeOrders"><Suspense><TableOrder /></Suspense></Guard>; }
