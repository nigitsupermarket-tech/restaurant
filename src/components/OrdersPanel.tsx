"use client";
import { useState } from "react";
import type { Order } from "@/lib/types";
import { actionsFor, minutesSince, statusLabel, nairaText } from "@/lib/menu";
import { Badge, Button, Empty, Field, Input, Modal } from "./ui";
import { fmtTime } from "@/lib/time";
import { Printer } from "lucide-react";
import { STATION_LABEL, stationOf } from "@/lib/stations";

const TONE: Record<string, "green" | "red" | "amber" | "gray" | "blue"> = { NOT_ATTENDED: "red", ATTENDING: "amber", READY: "green", SERVED: "gray", CANCELLED: "gray" };

/** A list of order tickets with the buttons this role may press. `onPrint` (station screens, waiters) adds a "Print again" button. */
export function OrdersPanel({ orders, role, onStatus, onPrint, sym = "₦" }: { orders: Order[]; role: string; onStatus: (o: Order, to: string, reason?: string) => Promise<void>; onPrint?: (o: Order) => Promise<void>; sym?: string }) {
  const [busy, setBusy] = useState<string | null>(null); const [cancel, setCancel] = useState<Order | null>(null); const [why, setWhy] = useState("");
  if (!orders.length) return <Empty text="No orders here" />;
  return (
    <>
    <ul className="space-y-3">
      {orders.map((o) => (
        <li key={o.id} className="rounded-2xl border border-gray-200 bg-white p-4 shadow-card">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div><p className="text-sm font-bold">{o.number} · {o.tableName}</p><p className="text-xs text-ink-variant">{fmtTime(o.createdAt)} · {minutesSince(o.createdAt)} min ago · by {o.source === "GUEST" ? "the guest (QR code)" : o.waiterName}</p></div>
            <div className="flex items-center gap-1.5">{o.source === "GUEST" && <Badge tone="blue">Guest</Badge>}{o.station && <Badge tone={o.station === "BAR" ? "blue" : "gray"}>{STATION_LABEL[stationOf(o)]}</Badge>}<Badge tone={TONE[o.status] ?? "gray"}>{statusLabel(o.status, o.station)}</Badge></div>
          </div>
          {(o.customerName || o.customerPhone) && <p className="mt-2 text-sm"><span className="font-semibold">{o.customerName}</span>{o.customerPhone ? ` · ${o.customerPhone}` : ""}</p>}
          <ul className="mt-2 divide-y divide-gray-100 text-sm">
            {o.items.map((l, i) => <li key={i} className="flex justify-between gap-3 py-1.5"><span><span className="num mr-2 font-bold">{l.qty}×</span>{l.name}{l.note && <span className="ml-2 rounded bg-amber-soft px-1.5 py-0.5 text-xs text-amber-ink">{l.note}</span>}</span><span className="num text-ink-variant">{nairaText(l.qty * l.price, sym)}</span></li>)}
          </ul>
          {o.note && <p className="mt-2 rounded-lg bg-amber-soft px-3 py-2 text-sm text-amber-ink">Note: {o.note}</p>}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold num">{nairaText(o.total, sym)}</p>
            <div className="flex flex-wrap gap-2">
              {onPrint && o.status !== "CANCELLED" && <Button size="sm" variant="ghost" loading={busy === o.id + "PRINT"} disabled={!!busy} onClick={async () => { setBusy(o.id + "PRINT"); try { await onPrint(o); } finally { setBusy(null); } }}><Printer className="h-4 w-4" />{o.printCount ? "Print again" : "Print"}</Button>}
              {actionsFor(role, o.status, o.station).map((a) => (
                <Button key={a.to} size="sm" variant={a.tone} loading={busy === o.id + a.to} disabled={!!busy}
                  onClick={async () => { if (a.to === "CANCELLED") { setWhy(""); setCancel(o); return; } setBusy(o.id + a.to); try { await onStatus(o, a.to); } finally { setBusy(null); } }}>{a.label}</Button>
              ))}
            </div>
          </div>
          {o.statusByName && o.status !== "NOT_ATTENDED" && <p className="mt-2 text-[11px] text-outline">{statusLabel(o.status, o.station)} by {o.statusByName}</p>}
        </li>
      ))}
    </ul>
      <Modal open={!!cancel} onClose={() => setCancel(null)} title={cancel ? `Cancel ${cancel.number}?` : ""} footer={<><Button variant="ghost" onClick={() => setCancel(null)}>Keep the order</Button><Button variant="danger" disabled={why.trim().length < 3 || !!busy} loading={!!busy} onClick={async () => { if (!cancel) return; setBusy(cancel.id + "CANCELLED"); try { await onStatus(cancel, "CANCELLED", why.trim()); setCancel(null); } finally { setBusy(null); } }}>Cancel order</Button></>}>
        <div className="space-y-3"><p className="text-sm text-ink-variant">A reason is required and is kept on the order. If the kitchen has already started, the owner is asked to review it, and the ingredients are not put back automatically.</p><Field label="Why is it being cancelled?"><Input autoFocus value={why} onChange={(e) => setWhy(e.target.value)} placeholder="e.g. guest left before it came" /></Field></div>
      </Modal>
    </>
  );
}
