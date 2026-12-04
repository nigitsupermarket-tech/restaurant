"use client";
import { Suspense, useCallback, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Plus } from "lucide-react";
import { get, patch, rs } from "@/lib/api";
import { friendlyError } from "@/lib/errors";
import { splitOrders, startOfDayISO } from "@/lib/guest";
import { usePoll } from "@/lib/usePoll";
import type { Order } from "@/lib/types";
import { useAuth } from "@/store/auth";
import { toast } from "@/store/toast";
import { Guard } from "@/components/Guard";
import { OrdersPanel } from "@/components/OrdersPanel";
import { Badge, Spinner } from "@/components/ui";

/** The page behind the STAFF QR code: every order on one table today — status, who created it (a staff member or the guest) — with the buttons this role may press. */
function TableOrders() {
  const id = useSearchParams().get("id") ?? ""; const { me } = useAuth();
  const [orders, setOrders] = useState<Order[] | null>(null); const [err, setErr] = useState("");
  const load = useCallback(async () => {
    try { setOrders(await get<Order[]>(rs("/orders"), { tableId: id, from: startOfDayISO(), limit: 200 })); setErr(""); } catch (e) { setErr(friendlyError(e)); }
  }, [id]);
  usePoll(load, 8000, !!id);
  const onStatus = async (o: Order, to: string, reason?: string) => { try { await patch(rs(`/orders/${o.id}/status`), { status: to, ...(reason && { reason }) }); await load(); } catch (e) { toast.err(friendlyError(e)); await load(); } };

  if (!id) return <div className="p-8 text-center">This link has no table. Scan the staff QR code on the table again.</div>;
  const { open, done } = splitOrders(orders ?? []);
  const name = orders?.[0]?.tableName;
  const guestOpen = open.filter((o) => o.source === "GUEST").length;
  return (
    <div className="mx-auto max-w-2xl p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
        <Link href={me?.policy.canFloor ? "/floor/" : "/admin/"} className="flex items-center gap-1 text-sm font-semibold text-gray-600 hover:text-brand-700"><ArrowLeft className="h-4 w-4" />Back</Link>
        {me?.policy.canTakeOrders && <Link href={`/floor/table/?id=${encodeURIComponent(id)}`} className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-sm font-semibold text-white hover:bg-primary-container"><Plus className="h-4 w-4" />Take an order</Link>}
      </div>
      <h1 className="text-2xl font-bold">{name ? name : "Table"} <span className="text-base font-medium text-ink-variant">· today</span></h1>
      <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-ink-variant">{open.length} open{guestOpen > 0 && <Badge tone="blue">{guestOpen} from guests</Badge>}<span>·</span>{done.length} finished</p>
      {err && <p role="alert" className="mt-3 rounded-lg bg-error-soft px-3 py-2 text-sm text-error-ink">{err}</p>}
      {!orders && !err ? <Spinner /> : (
        <div className="mt-5 space-y-6">
          <section><h2 className="label mb-2">Open orders</h2><OrdersPanel orders={open} role={me?.role ?? ""} onStatus={onStatus} /></section>
          {done.length > 0 && <section><h2 className="label mb-2">Finished today</h2><OrdersPanel orders={done} role={me?.role ?? ""} onStatus={onStatus} /></section>}
        </div>)}
    </div>
  );
}
export default function Page() { return <Guard need="canViewOrders"><Suspense><TableOrders /></Suspense></Guard>; }
