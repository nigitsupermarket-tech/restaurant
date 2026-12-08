"use client";
import { useState } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight } from "lucide-react";
import { get, rs } from "@/lib/api";
import { useLoad } from "@/lib/useLoad";
import { usePoll } from "@/lib/usePoll";
import { nairaText } from "@/lib/menu";
import type { Order } from "@/lib/types";
import { Badge, Card, ErrorBox, PageHeader, Select, Spinner, Stat } from "@/components/ui";
import { Bars, HBars } from "@/components/charts";
import { fmtTime } from "@/lib/time";
import { useAuth } from "@/store/auth";

const mins = (n: number | null | undefined) => (n == null ? "—" : `${n.toFixed(1)} min`);
const Section = ({ title, hint, children, className }: { title: string; hint?: string; children: React.ReactNode; className?: string }) => <Card className={`p-5 ${className ?? ""}`}><h2 className="font-bold">{title}</h2>{hint && <p className="mb-3 text-xs text-ink-variant">{hint}</p>}<div className={hint ? "" : "mt-3"}>{children}</div></Card>;
const Link2 = ({ href, children }: { href: string; children: React.ReactNode }) => <Link href={href} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">{children}<ArrowRight className="h-3.5 w-3.5" /></Link>;

export default function Overview() {
  const { me } = useAuth(); const p = me!.policy; const [days, setDays] = useState(30);
  const dash = useLoad(() => get<any>(rs("/dashboard"), { days }), [days]);
  const [open, setOpen] = useState<Order[] | null>(null);
  usePoll(async () => { if (p.canViewOrders) setOpen(await get<Order[]>(rs("/orders"), { active: 1 })); }, 15000, !!me);
  const d = dash.data; const role = me!.role;
  const subtitle = role === "ADMIN" ? "Everything, including what is waiting for your decision" : role === "MANAGER" ? "Sales, stock and how the team is doing" : role === "ACCOUNTANT" ? "Sales, losses and stock value (read only)" : role === "KITCHEN" ? "Your queue, your stock and what is coming in" : "Your tickets";
  return (
    <>
      <PageHeader title="Overview" sub={subtitle} actions={d && d.blocks.some((b: string) => ["sales", "losses", "mine"].includes(b)) ? <Select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Period"><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option><option value={90}>Last 90 days</option></Select> : undefined} />
      {dash.error && <ErrorBox text={dash.error} retry={dash.reload} />}
      {!d ? (dash.loading ? <Spinner /> : null) : <>
        {d.approvals && <div data-guide="block:approvals"><Approvals a={d.approvals} /></div>}
        {d.sales && <div data-guide="block:sales"><Sales s={d.sales} days={d.days} /></div>}
        {d.mine && <div data-guide="block:mine"><Mine m={d.mine} kitchen={role === "KITCHEN"} /></div>}
        {d.operations && <div data-guide="block:operations"><Operations o={d.operations} role={role} /></div>}
        {(d.stock || d.losses || d.transfers) && <div className="mb-6 grid gap-4 lg:grid-cols-2">
          {d.stock && <div data-guide="block:stock"><StockBlock s={d.stock} money={role !== "KITCHEN"} /></div>}
          {d.losses && <div data-guide="block:losses"><Losses l={d.losses} /></div>}
          {d.transfers && <div data-guide="block:transfers"><Transfers t={d.transfers} /></div>}
          {d.incoming && <div data-guide="block:incoming"><Section title="Coming from the warehouse"><p className="text-sm">{d.incoming.transfers ? <><b>{d.incoming.transfers}</b> transfer{d.incoming.transfers > 1 ? "s" : ""} on the way. <Link2 href="/admin/transfers/">Count them in</Link2></> : "Nothing on the way."}</p></Section></div>}
          {d.assignedStocktakes && d.assignedStocktakes.length > 0 && <div data-guide="block:assigned"><Section title="Stocktakes for you">{d.assignedStocktakes.map((s: any) => <p key={s.id} className="text-sm"><Link2 href={`/admin/stocktakes/?id=${s.id}`}>{s.number} · {s.title}</Link2></p>)}</Section></div>}
        </div>}
        {d.patterns && <div data-guide="block:patterns"><Patterns p={d.patterns} /></div>}
      </>}
      {p.canViewOrders && <div data-guide="block:open"><Card className="p-5"><h2 className="mb-3 font-bold">Open orders</h2>
        {!open ? <Spinner /> : !open.length ? <p className="text-sm text-ink-variant">Nothing open.</p> : (
          <ul className="divide-y divide-gray-100 text-sm">{open.map((o) => <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5"><span><b>{o.tableName}</b> · {o.number} · {fmtTime(o.createdAt)} · {o.waiterName}</span><span className="flex items-center gap-3"><span className="num">{nairaText(o.total)}</span><Badge tone={o.status === "READY" ? "green" : o.status === "ATTENDING" ? "amber" : "red"}>{o.status.replace(/_/g, " ")}</Badge></span></li>)}</ul>)}
      </Card></div>}
    </>
  );
}

function Approvals({ a }: { a: any }) {
  const rows = [["Adjustment requests", a.adjustments, "/admin/stock/requests/"], ["Refund requests", a.refunds, "/admin/orders/"], ["Cancellations to review", a.cancellationsToReview, "/admin/orders/"], ["Stocktakes to approve", a.stocktakesToApprove, "/admin/stocktakes/"]] as const;
  const total = rows.reduce((x, r) => x + r[1], 0);
  return (
    <Card className="mb-6 border-l-4 border-l-amber-400 p-5">
      <div className="mb-2 flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-amber-600" /><h2 className="font-bold">{total ? `${total} waiting for your decision` : "Nothing is waiting for you"}</h2></div>
      {total > 0 && <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm">{rows.filter((r) => r[1] > 0).map(([t, n, href]) => <Link key={t} href={href} className="hover:underline"><b>{n}</b> {t.toLowerCase()}</Link>)}</div>}
      {a.ownerCorrections > 0 && <p className="mt-2 text-xs text-ink-variant">{a.ownerCorrections} stock correction{a.ownerCorrections > 1 ? "s were" : " was"} entered and approved by the same person (the owner) in this period.</p>}
    </Card>
  );
}

function Sales({ s, days }: { s: any; days: number }) {
  const hours = (s.byHour as number[]).map((v, h) => ({ key: `${String(h).padStart(2, "0")}:00`, value: v, tip: `${v} orders` })).filter((_, h) => h >= 6 || (s.byHour as number[])[h] > 0);
  return (<>
    <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <Stat label={`Net sales · ${days} days`} value={nairaText(s.net)} sub={`${s.servedOrders} served · average ${nairaText(s.averageTicket)}`} tone="green" />
      <Stat label="Discounts" value={nairaText(s.discounts)} sub={`${s.discountRate}% of gross${s.complimentary.count ? ` · ${s.complimentary.count} complimentary (${nairaText(s.complimentary.value)})` : ""}`} />
      <Stat label="Refunds" value={nairaText(s.refunds)} sub="approved refunds" />
      <Stat label="Cancelled" value={s.cancelled.count} sub={`${s.cancelled.rate}% of orders${s.cancelled.afterPreparation ? ` · ${s.cancelled.afterPreparation} after cooking started (${nairaText(s.cancelled.afterPreparationValue)})` : ""}`} tone={s.cancelled.afterPreparation ? "red" : undefined} />
    </div>
    <div className="mb-6 grid gap-4 lg:grid-cols-3">
      <Section title="Net sales per day" className="lg:col-span-2"><Bars label="Net sales per day" data={s.byDay.map((x: any) => ({ key: x.date.slice(5), value: x.net, tip: `${nairaText(x.net)} · ${x.orders} orders` }))} fmt={nairaText} /></Section>
      <Section title="Busy hours" hint="Orders served, by hour of day"><Bars label="Orders by hour" data={hours} height={120} /></Section>
      <Section title="Best sellers" className="lg:col-span-3" hint="By sales. Food-cost % appears where every ingredient has a cost."><HBars rows={s.topItems.map((i: any) => ({ label: i.name, value: i.sales, sub: `${i.qty} sold${i.foodCostPct != null ? ` · food cost ${i.foodCostPct}%` : ""}` }))} fmt={nairaText} /></Section>
    </div>
  </>);
}

function Mine({ m, kitchen }: { m: any; kitchen: boolean }) {
  return <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
    {m.orders !== undefined && <><Stat label="Your orders" value={m.orders} sub={`${m.served} served · ${m.open} open`} /><Stat label="Your sales" value={nairaText(m.sales)} sub={`average ticket ${nairaText(m.averageTicket)}`} tone="green" /><Stat label="Cancelled" value={m.cancelled} /></>}
    {kitchen && <><Stat label="Usage entries today" value={m.usageToday} /><Stat label="Wastage entries today" value={m.wastageToday} sub={`${m.wastageInPeriod} in this period`} /><Stat label="Your open requests" value={m.openRequests ?? 0} sub="stock adjustments awaiting the owner" /></>}
  </div>;
}

function Operations({ o, role }: { o: any; role: string }) {
  return (<div className="mb-6 grid gap-4 lg:grid-cols-3">
    <Section title="Kitchen speed" hint="From order taken to marked ready">
      {role === "KITCHEN" ? <p className="text-sm">Queue <b>{o.queue}</b> · ready to serve <b>{o.ready}</b><br />Team average <b>{mins(o.averagePrepMinutes)}</b> · yours <b>{mins(o.myAveragePrepMinutes)}</b></p> : <p className="text-sm">Average <b>{mins(o.averagePrepMinutes)}</b> over {o.prepSamples} orders · <b>{o.open}</b> open now</p>}
    </Section>
    {o.waiters && <Section title="Waiters" className="lg:col-span-2" hint="Net sales served (discounts and refunds taken off)"><HBars rows={o.waiters.map((w: any) => ({ label: w.name, value: w.sales, sub: `${w.orders} orders${w.cancelled ? ` · ${w.cancelled} cancelled` : ""}${w.discounts ? ` · ${nairaText(w.discounts)} discounted` : ""}` }))} fmt={nairaText} /></Section>}
  </div>);
}

function StockBlock({ s, money }: { s: any; money: boolean }) {
  const total = Math.max(1, s.items); const seg = [{ k: "ok", n: s.ok, label: "In stock", cls: "bg-brand-600" }, { k: "low", n: s.lowCount, label: "Running low", cls: "bg-amber-500" }, { k: "out", n: s.outCount, label: "Out", cls: "bg-error" }];
  const Row = ({ x, tone }: { x: any; tone: "red" | "amber" }) => (
    <li className="flex items-center gap-3 py-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {x.image ? <img src={x.image} alt="" className="h-9 w-9 shrink-0 rounded-lg object-cover" /> : <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-surface-low text-xs font-bold text-outline">{x.name.charAt(0)}</span>}
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{x.name}</span>
      <span className="text-right text-sm"><Badge tone={tone}>{x.qty <= 0 ? "Out" : `${x.qty} ${x.unit}`}</Badge>{x.lowAt > 0 && <span className="mt-0.5 block text-[11px] text-outline">low at {x.lowAt}</span>}</span>
    </li>);
  return <Section title="Stock" hint={money ? `${s.items} items${s.value != null ? ` · worth ${nairaText(s.value)}` : ""}${s.uncosted ? ` · ${s.uncosted} without a cost` : ""}` : `${s.items} items`}>
    <div className="mb-3 flex h-3 overflow-hidden rounded-full bg-surface-low" role="img" aria-label={seg.map((x) => `${x.n} ${x.label.toLowerCase()}`).join(", ")}>{seg.map((x) => x.n > 0 && <div key={x.k} className={`${x.cls} first:rounded-l-full last:rounded-r-full`} style={{ width: `${(x.n / total) * 100}%` }} />)}</div>
    <div className="mb-3 grid grid-cols-3 gap-2 text-center">{seg.map((x) => <div key={x.k} className="rounded-xl bg-surface-low px-2 py-2"><p className="num text-xl font-bold">{x.n}</p><p className="flex items-center justify-center gap-1 text-[11px] text-ink-variant"><span className={`h-2 w-2 rounded-full ${x.cls}`} />{x.label}</p></div>)}</div>
    {s.out.length + s.low.length === 0 ? <p className="py-3 text-center text-sm text-ink-variant">Everything is above its low level.</p> : (
      <ul className="divide-y divide-gray-100">{s.out.slice(0, 4).map((x: any) => <Row key={x.id} x={x} tone="red" />)}{s.low.slice(0, 5).map((x: any) => <Row key={x.id} x={x} tone="amber" />)}</ul>)}
    {s.outCount + s.lowCount > 9 && <p className="mt-1 text-xs text-outline">and {s.outCount + s.lowCount - Math.min(9, s.out.slice(0, 4).length + s.low.slice(0, 5).length)} more</p>}
    <div className="mt-3"><Link2 href="/admin/stock/">Open stock</Link2></div>
  </Section>;
}

function Losses({ l }: { l: any }) {
  return <Section title="Wastage and losses" hint={`${l.entries} entries${l.flagged ? ` · ${l.flagged} flagged` : ""}${l.value != null ? ` · ${nairaText(l.value)} · ${l.shareOfUsagePct}% of what was used` : ""}`}>
    <HBars rows={l.byReason.map((r: any) => ({ label: r.label, value: l.value != null ? r.value : r.qty, sub: `${r.count}×` }))} fmt={l.value != null ? nairaText : String} empty="No losses recorded." />
    {l.byProduct?.length > 0 && <p className="mt-3 text-xs text-ink-variant">Most lost: {l.byProduct.slice(0, 3).map((x: any) => x.name).join(", ")}</p>}
    <div className="mt-3"><Link2 href="/admin/stock-reports/">Full wastage report</Link2></div>
  </Section>;
}

function Transfers({ t }: { t: any }) {
  return <Section title="Warehouse transfers" hint="Goods sent to you, counted in by you">
    <p className="text-sm"><b>{t.outstanding}</b> sent but not yet received{t.overdue > 0 && <> · <Badge tone="red">{t.overdue} overdue</Badge></>}{t.outstandingValue > 0 && <> · {nairaText(t.outstandingValue)}</>}</p>
    <p className="mt-1 text-sm"><b>{t.openDiscrepancies}</b> unresolved discrepanc{t.openDiscrepancies === 1 ? "y" : "ies"}{t.openDiscrepancyValue > 0 && <> · {nairaText(t.openDiscrepancyValue)}</>}</p>
    <div className="mt-3"><Link2 href="/admin/transfers/">Open transfers</Link2></div>
  </Section>;
}

function Patterns({ p }: { p: any }) {
  const n = p.repeatedAdjustments.length + p.unusualConsumption.length;
  return <Section title="Worth a look" className="mb-6" hint="Patterns that may be nothing, or may be a leak. These are prompts to check, not conclusions.">
    {!n ? <p className="text-sm text-ink-variant">Nothing unusual in this period.</p> : <ul className="space-y-2 text-sm">
      {p.unusualConsumption.map((x: any) => <li key={x.itemId + x.date} className="flex gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />{x.note}</li>)}
      {p.repeatedAdjustments.map((x: any, i: number) => <li key={i} className="flex gap-2"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />{x.note}</li>)}
    </ul>}
  </Section>;
}
