"use client";
import { useMemo, useRef, useState } from "react";
import { Bell, BellOff, ArrowLeft } from "lucide-react";
import { get, patch, rs, MASTER_TTL } from "@/lib/api";
import { friendlyError } from "@/lib/errors";
import { hasNewTickets } from "@/lib/menu";
import { usePoll } from "@/lib/usePoll";
import { useBeep } from "@/lib/useBeep";
import type { BoardRow, Order } from "@/lib/types";
import { useAuth } from "@/store/auth";
import { toast } from "@/store/toast";
import { Guard } from "@/components/Guard";
import { TableGrid } from "@/components/TableGrid";
import { OrdersPanel } from "@/components/OrdersPanel";
import { Button, ErrorBox, Spinner } from "@/components/ui";
import { boardOf } from "@/lib/kitchenBoard";

function Kitchen() {
  const { me } = useAuth(); const { ready, unlock, beep } = useBeep();
  const [tables, setTables] = useState<BoardRow[] | null>(null); const [orders, setOrders] = useState<Order[]>([]); const [pick, setPick] = useState<string | null>(null);
  const [sound, setSound] = useState(true); const [err, setErr] = useState(""); const seen = useRef<Set<string> | null>(null);
  const load = async () => {
    try {
      const [feed, tb] = await Promise.all([get<{ orders: Order[]; soundEnabled: boolean }>(rs("/orders/feed")), get<any[]>(rs("/tables"), undefined, { ttl: MASTER_TTL })]);
      setSound(feed.soundEnabled); setOrders(feed.orders); setTables(boardOf(tb, feed.orders)); setErr("");
      // a new ticket since the last look → chime (only when the admin has sound switched on)
      if (feed.soundEnabled && hasNewTickets(seen.current, feed.orders)) beep();
      seen.current = new Set(feed.orders.map((o) => o.id));
    } catch (e) { setErr(friendlyError(e)); }
  };
  usePoll(load, 5000);
  const mine = useMemo(() => orders.filter((o) => o.tableId === pick), [orders, pick]);
  const onStatus = async (o: Order, to: string, reason?: string) => { try { await patch(rs(`/orders/${o.id}/status`), { status: to, ...(reason && { reason }) }); await load(); } catch (e) { toast.err(friendlyError(e)); await load(); } };
  const chosen = tables?.find((t) => t.id === pick);
  return (
    <main className="mx-auto max-w-7xl p-4 sm:p-6">
      {sound && !ready && <div className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-amber-soft px-4 py-3 text-sm text-amber-ink"><span>Tap to switch on the new-order sound on this screen.</span><Button size="sm" onClick={() => { unlock(); setTimeout(() => beep(), 150); }}><Bell className="h-4 w-4" />Enable sound</Button></div>}
      {!sound && <p className="mb-4 flex items-center gap-2 text-xs text-outline"><BellOff className="h-4 w-4" />The new-order sound is switched off by the admin.</p>}
      {err && <ErrorBox text={err} retry={load} />}
      {pick && chosen ? (
        <>
          <button onClick={() => setPick(null)} className="mb-3 flex items-center gap-1 text-sm font-semibold text-gray-600 hover:text-brand-700"><ArrowLeft className="h-4 w-4" />All tables</button>
          <h1 className="mb-3 text-2xl font-bold">{chosen.name} <span className="text-base font-medium text-ink-variant">· {mine.length} open order{mine.length === 1 ? "" : "s"}</span></h1>
          <OrdersPanel orders={mine} role={me?.role ?? ""} onStatus={onStatus} />
        </>
      ) : (
        <>
          <h1 className="mb-4 text-2xl font-bold">Kitchen</h1>
          {!tables && !err ? <Spinner /> : tables && <TableGrid rows={tables} mode="kitchen" onPick={(r) => setPick(r.id)} />}
        </>
      )}
    </main>
  );
}
export default function Page() { return <Guard need="canKitchen"><Kitchen /></Guard>; }
