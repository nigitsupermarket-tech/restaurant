"use client";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ClipboardList, ShoppingBag, Tablet, Smartphone, X, Minus, Plus, Send } from "lucide-react";
import { get, patch, post, rs, MASTER_TTL } from "@/lib/api";
import { friendlyError } from "@/lib/errors";
import { addToCart, setQty, cartCount, cartTotal, nairaText, type CartLine } from "@/lib/menu";
import { useMenu } from "@/lib/useMenu";
import { usePoll } from "@/lib/usePoll";
import { sentTo } from "@/lib/stations";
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
  const [cart, setCart] = useState<CartLine[]>([]); const [sheet, setSheet] = useState<null | "order" | "open">(null);
  const [customer, setCustomer] = useState(""); const [phone, setPhone] = useState(""); const [note, setNote] = useState(""); const [sending, setSending] = useState(false);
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
      const made = await post<{ tickets?: Order[] }>(rs("/orders"), { tableId: id, customerName: customer, customerPhone: phone, note, items: cart.map((l) => ({ itemId: l.itemId, qty: l.qty, ...(l.note ? { note: l.note } : {}) })) });
      toast.ok(`Sent to the ${sentTo(made.tickets ?? []).toLowerCase()}`); // food → kitchen, drinks → bar; each station prints its own slip setCart([]); setCustomer(""); setPhone(""); setNote(""); setSheet(null); router.push("/floor/");
    } catch (e) { toast.err(friendlyError(e)); } finally { setSending(false); }
  };
  const onStatus = async (o: Order, to: string, reason?: string) => { try { await patch(rs(`/orders/${o.id}/status`), { status: to, ...(reason && { reason }) }); await loadOpen(); } catch (e) { toast.err(friendlyError(e)); await loadOpen(); } };

  const bottomBar = (
    <div className="flex items-center gap-2 border-t border-white/15 bg-black/90 p-3 backdrop-blur">
      <button onClick={() => setSheet("open")} className="relative flex h-12 items-center gap-2 rounded-xl bg-white/10 px-4 text-sm font-semibold hover:bg-white/20"><ClipboardList className="h-5 w-5" />Open orders{open.length > 0 && <span className="rounded-full bg-gold-500 px-2 text-xs font-bold">{open.length}</span>}</button>
      <button disabled={!count} onClick={() => setSheet("order")} className="flex h-12 flex-1 items-center justify-between gap-2 rounded-xl bg-brand-600 px-4 text-sm font-bold text-white transition hover:bg-brand-500 disabled:opacity-40">
        <span className="flex items-center gap-2"><ShoppingBag className="h-5 w-5" />{count ? `${count} item${count > 1 ? "s" : ""}` : "Tap a dish to add it"}</span>{count > 0 && <span className="num">{nairaText(total, sym)}</span>}</button>
    </div>
  );
  const overlay = sheet && (
    <div className="absolute inset-0 z-30 flex flex-col justify-end bg-black/60" onMouseDown={(e) => e.target === e.currentTarget && setSheet(null)}>
      <div className="max-h-[90%] overflow-y-auto rounded-t-3xl bg-neutral-900 p-5 text-white">
        <div className="mb-3 flex items-center justify-between"><h2 className="text-lg font-bold">{sheet === "order" ? `New order · ${table?.name ?? ""}` : `Open orders · ${table?.name ?? ""}`}</h2>
          <button onClick={() => setSheet(null)} aria-label="Close" className="rounded-full p-1.5 hover:bg-white/10"><X className="h-5 w-5" /></button></div>
        {sheet === "open" ? <div className="text-ink"><OrdersPanel orders={open} role={me?.role ?? ""} onStatus={onStatus} sym={sym} /></div> : (
          <>
            <ul className="divide-y divide-white/10">
              {cart.map((l, k) => (
                <li key={l.itemId + k} className="py-3">
                  <div className="flex items-center justify-between gap-3"><span className="font-semibold">{l.name}</span><span className="num text-white/70">{nairaText(l.qty * l.price, sym)}</span></div>
                  <div className="mt-2 flex items-center gap-2">
                    <button onClick={() => setCart((c) => setQty(c, k, l.qty - 1))} aria-label="Less" className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15"><Minus className="h-4 w-4" /></button>
                    <span className="num w-6 text-center font-bold">{l.qty}</span>
                    <button onClick={() => setCart((c) => setQty(c, k, l.qty + 1))} aria-label="More" className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15"><Plus className="h-4 w-4" /></button>
                    <input value={l.note ?? ""} maxLength={200} onChange={(e) => setCart((c) => c.map((x, j) => (j === k ? { ...x, note: e.target.value || undefined } : x)))} placeholder="Note for this dish (no onions…)" className={`${input} !py-1.5 text-xs`} />
                  </div>
                </li>
              ))}
            </ul>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <input value={customer} onChange={(e) => setCustomer(e.target.value)} maxLength={80} placeholder="Customer name" className={input} />
              <input value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} inputMode="tel" placeholder="Phone (optional)" className={input} />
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
    ? <div className="flex min-h-[calc(100vh-56px)] flex-col items-center gap-3 bg-neutral-100 px-4 py-4"><div className="flex w-full max-w-[860px] items-center justify-between"><TableHeader name={table?.name} />{toggle}</div><DeviceFrame kind={device}>{screen}</DeviceFrame></div>
    : <div className="flex h-[calc(100dvh-56px)] flex-col"><div className="bg-white px-3 py-2"><TableHeader name={table?.name} /></div><div className="min-h-0 flex-1">{screen}</div></div>;
}
const TableHeader = ({ name }: { name?: string }) => <div className="flex items-center gap-3"><Link href="/floor/" className="flex items-center gap-1 text-sm font-semibold text-gray-600 hover:text-brand-700"><ArrowLeft className="h-4 w-4" />Tables</Link><span className="text-lg font-bold">{name ?? "…"}</span></div>;

export default function Page() { return <Guard need="canTakeOrders"><Suspense><TableOrder /></Suspense></Guard>; }
