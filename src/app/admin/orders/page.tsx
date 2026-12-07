"use client";
import { Pagination, usePaged } from "@/components/Pagination";
import { Fragment, useState } from "react";
import { get, post, rs } from "@/lib/api";
import { friendlyError } from "@/lib/errors";
import { useLoad } from "@/lib/useLoad";
import { nairaText, STATUS_LABEL } from "@/lib/menu";
import { fmtDateTime } from "@/lib/time";
import { useAuth } from "@/store/auth";
import { toast } from "@/store/toast";
import { STATION_LABEL, stationOf } from "@/lib/stations";
import type { Order } from "@/lib/types";
import { Badge, Button, Card, ErrorBox, Field, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";

const TONE: Record<string, any> = { NOT_ATTENDED: "red", ATTENDING: "amber", READY: "green", SERVED: "gray", CANCELLED: "gray" };
type Dlg = { kind: "discount" | "refund" | "review" | "reject"; o?: Order; refund?: any } | null;
export default function Orders() {
  const { me } = useAuth(); const p = me!.policy; const [status, setStatus] = useState(""); const [open, setOpen] = useState<string | null>(null);
  const { data, loading, error, reload } = useLoad(() => get<Order[]>(rs("/orders"), { status: status || undefined, limit: 200 }), [status]);
  const pg = usePaged(data ?? [], 25, status);
  const refunds = useLoad(() => (p.canApproveRefund ? get<any[]>(rs("/refunds"), { status: "PENDING" }) : Promise.resolve([])), []);
  const events = useLoad(() => (open ? get<any[]>(rs(`/orders/${open}/events`)) : Promise.resolve([])), [open]);
  const [dlg, setDlg] = useState<Dlg>(null); const [f, setF] = useState({ type: "DISCOUNT", mode: "percent", value: "", reason: "" }); const [busy, setBusy] = useState(false);
  const both = () => { reload(); refunds.reload(); events.reload(); };
  const run = async (fn: () => Promise<unknown>, ok: string) => { setBusy(true); try { await fn(); toast.ok(ok); setDlg(null); both(); } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); } };
  const submit = () => dlg && run(async () => {
    const o = dlg.o!;
    if (dlg.kind === "discount") await post(rs(`/orders/${o.id}/discount`), f.type === "COMPLIMENTARY" ? { type: "COMPLIMENTARY", reason: f.reason } : { type: "DISCOUNT", ...(f.mode === "percent" ? { percent: Number(f.value) } : { amount: Number(f.value) }), reason: f.reason });
    else if (dlg.kind === "refund") await post(rs(`/orders/${o.id}/refund`), { amount: Number(f.value), reason: f.reason });
    else if (dlg.kind === "review") await post(rs(`/orders/${o.id}/cancel-review`), { note: f.reason });
    else await post(rs(`/refunds/${dlg.refund.id}/reject`), { note: f.reason });
  }, "Done");
  const decideRefund = (r: any) => run(() => post(rs(`/refunds/${r.id}/approve`), {}), "Refund approved");
  const ask = (kind: NonNullable<Dlg>["kind"], o?: Order, refund?: any) => { setF({ type: "DISCOUNT", mode: "percent", value: "", reason: "" }); setDlg({ kind, o, refund }); };
  return (
    <>
      <PageHeader title="Orders" sub="Every ticket sent to the kitchen, newest first" actions={<Select value={status} onChange={(e) => setStatus(e.target.value)} className="!w-48"><option value="">All statuses</option>{Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>} />
      {error && <ErrorBox text={error} retry={reload} />}
      {(refunds.data?.length ?? 0) > 0 && <Card className="mb-4 border-l-4 border-l-amber-400 p-4"><h2 className="mb-2 font-bold">Refunds waiting for you</h2><ul className="divide-y divide-gray-100 text-sm">{refunds.data!.map((r) => <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2"><span><b>{r.orderNumber}</b> · {nairaText(r.amount)} · “{r.reason}” · asked by {r.requestedByName}</span>{r.requestedBy !== me!.id ? <span className="flex gap-2"><Button size="sm" loading={busy} onClick={() => decideRefund(r)}>Approve</Button><Button size="sm" variant="ghost" onClick={() => ask("reject", undefined, r)}>Reject</Button></span> : <span className="text-xs text-outline">your own request</span>}</li>)}</ul></Card>}
      <Card>{loading && !data ? <Spinner /> : (
        <Table head={["Ticket", "Table", "When", "Waiter", "Customer", { t: "Total", right: true }, "Status"]} empty={!data?.length}>
          {pg.slice.map((o) => { const net = o.total - (o.discountAmount ?? 0) - (o.refundedAmount ?? 0); return (<Fragment key={o.id}>
            <tr onClick={() => setOpen(open === o.id ? null : o.id)} className="cursor-pointer hover:bg-surface-low"><Td className="font-semibold">{o.number}{o.station && <span className="ml-2 text-xs font-normal text-ink-variant">{STATION_LABEL[stationOf(o)]}</span>}</Td><Td>{o.tableName}</Td><Td>{fmtDateTime(o.createdAt)}</Td><Td>{o.waiterName}</Td><Td>{o.customerName ?? "—"}</Td><Td right>{nairaText(o.total)}{(o.discountAmount || o.refundedAmount) ? <div className="text-xs text-outline">net {nairaText(net)}</div> : null}</Td><Td><Badge tone={TONE[o.status]}>{STATUS_LABEL[o.status]}</Badge>{o.cancelReview === "PENDING" && <Badge tone="red">Review</Badge>}</Td></tr>
            {open === o.id && <tr><td colSpan={7} className="bg-surface-low px-6 py-3 text-sm">
              <ul>{o.items.map((l, i) => <li key={i}>{l.qty}× {l.name}{l.note ? ` (${l.note})` : ""} — {nairaText(l.qty * l.price)}</li>)}</ul>{o.note && <p className="mt-1 text-amber-ink">Note: {o.note}</p>}
              {o.discountAmount ? <p className="mt-1">{o.discountType === "COMPLIMENTARY" ? "Complimentary" : "Discount"} {nairaText(o.discountAmount)} · “{o.discountReason}” · {o.discountByName}</p> : null}{o.refundedAmount ? <p className="mt-1">Refunded {nairaText(o.refundedAmount)}</p> : null}
              {o.status === "CANCELLED" && <p className="mt-1">Cancelled: “{o.cancelReason}”{o.cancelledAfterPrep && <> · <b>after cooking started</b></>}{o.cancelReview === "REVIEWED" && ` · reviewed: ${o.cancelReviewNote}`}</p>}
              <div className="mt-2 flex flex-wrap gap-2">{p.canDiscount && o.status !== "CANCELLED" && !o.discountAmount && <Button size="sm" variant="ghost" onClick={() => ask("discount", o)}>Discount or complimentary</Button>}{p.canRequestRefund && o.status === "SERVED" && <Button size="sm" variant="ghost" onClick={() => ask("refund", o)}>Request refund</Button>}{p.canReviewCancellations && o.cancelReview === "PENDING" && <Button size="sm" onClick={() => ask("review", o)}>Review cancellation</Button>}</div>
              <div className="mt-3 border-t border-gray-200 pt-2"><p className="label mb-1">History</p>{events.loading && !events.data ? <span className="text-xs text-outline">Loading…</span> : <ul className="space-y-0.5 text-xs text-ink-variant">{(events.data ?? []).map((e: any) => <li key={e.id}>{fmtDateTime(e.createdAt)} · {e.fromStatus ? `${STATUS_LABEL[e.fromStatus] ?? e.fromStatus} → ` : "Created as "}{STATUS_LABEL[e.toStatus] ?? e.toStatus} · {e.byName}{e.reason ? ` · “${e.reason}”` : ""}</li>)}</ul>}</div>
            </td></tr>}
          </Fragment>); })}
        </Table>)}<Pagination page={pg.page} pages={pg.pages} total={pg.total} size={pg.size} onPage={pg.setPage} /></Card>
      <Modal open={!!dlg} onClose={() => setDlg(null)} title={dlg ? { discount: `Discount ${dlg.o?.number}`, refund: `Refund ${dlg.o?.number}`, review: `Review cancellation ${dlg.o?.number}`, reject: "Reject refund" }[dlg.kind] : ""} footer={<><Button variant="ghost" onClick={() => setDlg(null)}>Cancel</Button><Button loading={busy} disabled={f.reason.trim().length < 3 || (["discount", "refund"].includes(dlg?.kind ?? "") && !(dlg?.kind === "discount" && f.type === "COMPLIMENTARY") && !Number(f.value))} onClick={submit}>Confirm</Button></>}>
        {dlg && <div className="space-y-3">
          {dlg.kind === "discount" && <><Field label="Kind"><Select value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}><option value="DISCOUNT">Discount</option><option value="COMPLIMENTARY">Complimentary (free) · owner only</option></Select></Field>
            {f.type === "DISCOUNT" && <div className="grid grid-cols-2 gap-3"><Field label="As"><Select value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })}><option value="percent">Percent</option><option value="amount">Amount</option></Select></Field><Field label={f.mode === "percent" ? "Percent" : "Amount"}><Input type="number" min={0} value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></Field></div>}
            <p className="text-xs text-ink-variant">Managers can give small discounts; anything larger, and every complimentary meal, is the owner&apos;s call.</p></>}
          {dlg.kind === "refund" && <Field label={`Amount (up to ${nairaText(dlg.o!.total - (dlg.o!.refundedAmount ?? 0))})`}><Input type="number" min={0} value={f.value} onChange={(e) => setF({ ...f, value: e.target.value })} /></Field>}
          <Field label={dlg.kind === "review" ? "Your review note" : "Reason"}><Input autoFocus value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></Field>
          {dlg.kind === "refund" && !p.canApproveRefund && <p className="text-xs text-ink-variant">The owner has to approve a refund before it counts.</p>}
        </div>}
      </Modal>
    </>
  );
}
