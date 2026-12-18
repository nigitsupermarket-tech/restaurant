"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Bell, BellOff, ArrowLeft, Printer, ChefHat, Wine } from "lucide-react";
import { get, patch, post, rs, MASTER_TTL } from "@/lib/api";
import { friendlyError } from "@/lib/errors";
import { hasNewTickets } from "@/lib/menu";
import { usePoll } from "@/lib/usePoll";
import { useBeep } from "@/lib/useBeep";
import { useMenu } from "@/lib/useMenu";
import { STATION_LABEL, STATIONS, onlyStation, stationCounts, wantsAutoPrint } from "@/lib/stations";
import type { PrintOrder } from "@/lib/printTicket";
import { canPrintDirect, loadPrinters, printOrder, printSlip } from "@/lib/printBridge";
import type { BoardRow, Order, Station } from "@/lib/types";
import { useAuth } from "@/store/auth";
import { toast } from "@/store/toast";
import { TableGrid } from "@/components/TableGrid";
import { OrdersPanel } from "@/components/OrdersPanel";
import { Button, ErrorBox, Spinner } from "@/components/ui";
import { boardOf } from "@/lib/kitchenBoard";

// Printing is set up per DEVICE, not per person: the kitchen computer and the bar computer each switch it on once.
// (Off by default on purpose: a manager looking at the bar screen on a phone must not take the print job away from the bar's printer.)
const flag = (k: string, dflt: boolean) => { try { const v = localStorage.getItem(k); return v === null ? dflt : v === "1"; } catch { return dflt; } };
const setFlag = (k: string, v: boolean) => { try { localStorage.setItem(k, v ? "1" : "0"); } catch { /* ignore */ } };
const K_AUTO = "rs_autoprint", K_PRICES = "rs_print_prices";
const ICON = { KITCHEN: ChefHat, BAR: Wine } as const;

const SAMPLE: PrintOrder = { number: "RO-TEST-0000", tableName: "Table 1", waiterName: "Test", createdAt: new Date().toISOString(), station: "KITCHEN", total: 8500, note: "This is a test slip", items: [{ itemId: "1", name: "Margherita", qty: 2, price: 3500 }, { itemId: "2", name: "Cola", qty: 1, price: 1500, note: "no ice" }] };

/** The kitchen and the bar screen: tickets of one station by table, a chime on a new one, and the ticket slip printing by itself. */
export function StationScreen({ initial }: { initial: Station }) {
  const { me } = useAuth(); const { ready, unlock, beep } = useBeep(); const { site } = useMenu();
  const locked: Station | null = me?.role === "KITCHEN" && me.station ? me.station : null;   // the server holds the same line
  const [picked, setPicked] = useState<Station>(initial); const station: Station = locked ?? picked;
  const [tables, setTables] = useState<any[] | null>(null); const [all, setAll] = useState<Order[] | null>(null); const [pick, setPick] = useState<string | null>(null);
  const [sound, setSound] = useState(true); const [err, setErr] = useState(""); const seen = useRef<Set<string> | null>(null);
  const [auto, setAuto] = useState(false); const [prices, setPrices] = useState(true); const [direct, setDirect] = useState(false);
  useEffect(() => { setAuto(flag(K_AUTO, false)); setPrices(flag(K_PRICES, true)); setDirect(canPrintDirect()); }, []);
  useEffect(() => { seen.current = null; setPick(null); }, [station]);   // another station: its first look is not "new"

  const opts = () => ({ restaurant: site.name, showPrices: prices, sym: site.currencySymbol });
  const load = async () => {
    try {
      const [feed, tb] = await Promise.all([get<{ orders: Order[]; soundEnabled: boolean }>(rs("/orders/feed")), get<any[]>(rs("/tables"), undefined, { ttl: MASTER_TTL })]);
      setSound(feed.soundEnabled); setAll(feed.orders); setTables(tb); setErr("");
      const mine = onlyStation(feed.orders, station);
      if (feed.soundEnabled && hasNewTickets(seen.current, mine)) beep();   // a new ticket for THIS station → chime
      seen.current = new Set(mine.map((o) => o.id));
    } catch (e) { setErr(friendlyError(e)); }
  };
  usePoll(load, 5000);

  const orders = useMemo(() => onlyStation(all ?? [], station), [all, station]);
  const counts = useMemo(() => stationCounts(all ?? []), [all]);
  const board: BoardRow[] | null = useMemo(() => (tables && all ? boardOf(tables, orders) : null), [tables, all, orders]);
  const mine = useMemo(() => orders.filter((o) => o.tableId === pick), [orders, pick]);

  // ── auto-print: ask the server "may I print this?" — one screen is told yes, once ──
  const asked = useRef<Set<string>>(new Set()); const printing = useRef(false);
  useEffect(() => {
    if (!auto || !orders.length || printing.current) return;
    const todo = orders.filter((o) => wantsAutoPrint(o) && !asked.current.has(o.id));
    if (!todo.length) return;
    printing.current = true;
    (async () => {
      for (const o of todo) {
        asked.current.add(o.id);
        try {
          const r = await post<{ order: Order; claimed: boolean }>(rs(`/orders/${o.id}/print-claim`));
          if (r.claimed) await printSlip(r.order, opts(), direct ? await loadPrinters() : undefined);
        } catch (e) { asked.current.delete(o.id); toast.err(`Could not print ${o.number}: ${friendlyError(e)}`); break; }
      }
    })().finally(() => { printing.current = false; load(); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto, orders]);

  const onStatus = async (o: Order, to: string, reason?: string) => { try { await patch(rs(`/orders/${o.id}/status`), { status: to, ...(reason && { reason }) }); await load(); } catch (e) { toast.err(friendlyError(e)); await load(); } };
  const onPrint = async (o: Order) => { try { await printOrder(o, opts(), direct ? await loadPrinters() : undefined); await load(); } catch (e) { toast.err(friendlyError(e)); } };
  const chosen = board?.find((t) => t.id === pick);
  const Icon = ICON[station];

  return (
    <main className="mx-auto max-w-7xl p-4 sm:p-6">
      {sound && !ready && <div className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-amber-soft px-4 py-3 text-sm text-amber-ink"><span>Tap to switch on the new-order sound on this screen.</span><Button size="sm" onClick={() => { unlock(); setTimeout(() => beep(), 150); }}><Bell className="h-4 w-4" />Enable sound</Button></div>}
      {!sound && <p className="mb-4 flex items-center gap-2 text-xs text-outline"><BellOff className="h-4 w-4" />The new-order sound is switched off by the admin.</p>}
      {err && <ErrorBox text={err} retry={load} />}

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-2xl font-bold"><Icon className="h-6 w-6 text-brand-700" />{STATION_LABEL[station]}</h1>
        {!locked && (
          <div className="flex rounded-full bg-gray-100 p-1" role="tablist" aria-label="Station">
            {STATIONS.map((s) => <button key={s} role="tab" aria-selected={station === s} onClick={() => setPicked(s)} className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold transition ${station === s ? "bg-white shadow" : "text-gray-500 hover:text-gray-800"}`}>{STATION_LABEL[s]}{counts[s] > 0 && <span className="num rounded-full bg-gold-500 px-2 text-xs font-bold text-white">{counts[s]}</span>}</button>)}
          </div>)}
      </div>

      <section className="mb-5 rounded-xl border border-gray-200 bg-white p-3 text-sm" aria-label="Printing on this device">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <label className="flex items-center gap-2 font-semibold"><input type="checkbox" checked={auto} onChange={(e) => { setAuto(e.target.checked); setFlag(K_AUTO, e.target.checked); }} /><Printer className="h-4 w-4" />Print new {STATION_LABEL[station].toLowerCase()} tickets on this device</label>
          <label className="flex items-center gap-2 text-ink-variant"><input type="checkbox" checked={prices} onChange={(e) => { setPrices(e.target.checked); setFlag(K_PRICES, e.target.checked); }} />Show prices on the slip</label>
          <button onClick={async () => { try { await printSlip({ ...SAMPLE, station, createdAt: new Date().toISOString() }, opts(), direct ? await loadPrinters() : undefined); } catch (e) { toast.err(friendlyError(e)); } }} className="font-semibold text-brand-700 underline">Print a test slip</button>
        </div>
        <p className="mt-1.5 text-xs text-outline">{direct ? `This app prints straight to the ${STATION_LABEL[station].toLowerCase()} printer set in Settings, over the Wi-Fi.${auto ? " It also prints each new ticket for this station by itself." : " Switch on the first box to print new tickets by themselves."}` : auto ? "This device prints each new ticket for this station by itself. Leave it switched on only on the computer next to the printer." : "Off. Switch it on once, on the computer next to the printer. Other screens (a manager's phone) should leave it off, so the printer here gets every slip."}</p>
      </section>

      {pick && chosen ? (
        <>
          <button onClick={() => setPick(null)} className="mb-3 flex items-center gap-1 text-sm font-semibold text-gray-600 hover:text-brand-700"><ArrowLeft className="h-4 w-4" />All tables</button>
          <h2 className="mb-3 text-2xl font-bold">{chosen.name} <span className="text-base font-medium text-ink-variant">· {mine.length} open order{mine.length === 1 ? "" : "s"}</span></h2>
          <OrdersPanel orders={mine} role={me?.role ?? ""} onStatus={onStatus} onPrint={onPrint} sym={site.currencySymbol} />
        </>
      ) : !board && !err ? <Spinner /> : board && <TableGrid rows={board} mode="kitchen" onPick={(r) => setPick(r.id)} />}
    </main>
  );
}
