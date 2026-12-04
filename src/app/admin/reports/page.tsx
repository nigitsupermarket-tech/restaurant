"use client";
import { useState } from "react";
import { get, rs } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { nairaText } from "@/lib/menu";
import { Card, ErrorBox, Field, Input, PageHeader, Spinner, Stat, Table, Td } from "@/components/ui";

const iso = (d: Date) => d.toISOString().slice(0, 10);
const Bars = ({ rows }: { rows: { label: string; value: number }[] }) => { const max = Math.max(1, ...rows.map((r) => r.value)); return (
  <div role="img" aria-label="Sales per day" className="flex h-40 items-end gap-1.5">{rows.map((r) => <div key={r.label} className="group relative flex-1" title={`${r.label}: ${nairaText(r.value)}`}><div className="w-full rounded-t bg-brand-600 transition group-hover:bg-brand-700" style={{ height: `${Math.max(2, (r.value / max) * 100)}%` }} /></div>)}</div>); };

export default function Reports() {
  const [from, setFrom] = useState(iso(new Date(Date.now() - 29 * 86400000))); const [to, setTo] = useState(iso(new Date()));
  const { data, loading, error, reload } = useLoad(() => get<any>(rs("/reports"), { from: new Date(from + "T00:00:00").toISOString(), to: new Date(to + "T23:59:59").toISOString() }), [from, to]);
  return (
    <>
      <PageHeader title="Reports" sub="Sales come from served orders only" actions={<div className="flex gap-2"><Field label="From"><Input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} /></Field><Field label="To"><Input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} /></Field></div>} />
      {error && <ErrorBox text={error} retry={reload} />}
      {loading && !data ? <Spinner /> : data && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-4"><Stat label="Sales" value={nairaText(data.totals.sales)} tone="green" /><Stat label="Served orders" value={data.totals.servedOrders} /><Stat label="Average order" value={nairaText(data.totals.average)} /><Stat label="Cancelled" value={data.totals.cancelled} /></div>
          <div className="grid gap-4 sm:grid-cols-4"><Stat label="Discounts given" value={nairaText(data.totals.discounts ?? 0)} /><Stat label="Refunds" value={nairaText(data.totals.refunds ?? 0)} /><Stat label="Net sales" value={nairaText(data.totals.net ?? data.totals.sales)} tone="green" /><Stat label="Free meals" value={`${nairaText(data.totals.complimentaryValue ?? 0)}`} /></div>
          {(data.totals.cancelledAfterPreparation ?? 0) > 0 && <p className="text-sm text-amber-ink">{data.totals.cancelledAfterPreparation} order(s) were cancelled after cooking started ({nairaText(data.totals.cancelledValue ?? 0)} cancelled in all).</p>}
          <Card className="p-5"><h2 className="mb-1 font-bold">Sales per day</h2><p className="mb-4 text-xs text-ink-variant">{data.byDay.length ? `${data.byDay[0].date} to ${data.byDay[data.byDay.length - 1].date}` : "No served orders in this period"}</p>{data.byDay.length > 0 && <Bars rows={data.byDay.map((d: any) => ({ label: d.date, value: d.sales }))} />}</Card>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card><h2 className="p-5 pb-0 font-bold">Best sellers</h2><Table head={["Item", { t: "Qty", right: true }, { t: "Sales", right: true }]} empty={!data.topItems.length}>{data.topItems.map((t: any) => <tr key={t.name}><Td>{t.name}</Td><Td right>{t.qty}</Td><Td right>{nairaText(t.sales)}</Td></tr>)}</Table></Card>
            <Card><h2 className="p-5 pb-0 font-bold">By waiter</h2><Table head={["Waiter", { t: "Orders", right: true }, { t: "Sales", right: true }]} empty={!data.byWaiter.length}>{data.byWaiter.map((t: any) => <tr key={t.name}><Td>{t.name}</Td><Td right>{t.orders}</Td><Td right>{nairaText(t.sales)}</Td></tr>)}</Table></Card>
            <Card><h2 className="p-5 pb-0 font-bold">By table</h2><Table head={["Table", { t: "Orders", right: true }, { t: "Sales", right: true }]} empty={!data.byTable.length}>{data.byTable.map((t: any) => <tr key={t.name}><Td>{t.name}</Td><Td right>{t.orders}</Td><Td right>{nairaText(t.sales)}</Td></tr>)}</Table></Card>
          </div>
        </div>)}
    </>
  );
}
