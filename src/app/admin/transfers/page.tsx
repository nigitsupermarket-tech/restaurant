"use client";
import { Paged } from "@/components/Pagination";
import { useState } from "react";
import { PackageCheck, Truck, AlertTriangle } from "lucide-react";
import { get, post, rs } from "@/lib/api";
import { friendlyError } from "@/lib/errors";
import { useLoad } from "@/lib/useLoad";
import { fmtDateTime } from "@/lib/time";
import { nairaText } from "@/lib/menu";
import { useAuth } from "@/store/auth";
import { toast } from "@/store/toast";
import { Badge, Button, Card, ErrorBox, Field, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { EvidenceInput } from "@/components/EvidenceInput";

const TONE: Record<string, any> = { DISPATCHED: "amber", PARTIALLY_RECEIVED: "amber", RECEIVED: "green", CLOSED: "gray" };
const DTONE: Record<string, any> = { SHORTAGE: "red", DAMAGED: "red", WRONG_PRODUCT: "red", EXCESS: "amber" };
type L = { good: string; damaged: string; wrong: string; reason: string; photos: string[]; stockItemId: string };
const key = () => `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

export default function Transfers() {
  const { me } = useAuth(); const p = me!.policy; const [tab, setTab] = useState<"open" | "done" | "disc">("open");
  const list = useLoad(() => get<any[]>(rs("/transfers"), tab === "done" ? { all: 1 } : undefined), [tab]);
  const disc = useLoad(() => get<any>(rs("/transfers/discrepancies")), [tab]);
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <>
      <PageHeader title="Transfers from the warehouse" sub="Count what physically arrived. Your stock only goes up by what you confirm here; the warehouse's own records are separate." />
      <div className="mb-4 flex gap-2">{([["open", "On the way", Truck], ["done", "All transfers", PackageCheck], ["disc", "Discrepancies", AlertTriangle]] as const).map(([k, t, Icon]) => <button key={k} onClick={() => setTab(k)} className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm font-medium ${tab === k ? "bg-brand-50 text-brand-700" : "text-gray-600 hover:bg-gray-100"}`}><Icon className="h-4 w-4" />{t}{k === "disc" && disc.data?.summary.open > 0 && <span className="rounded-full bg-red-100 px-1.5 text-xs text-red-700">{disc.data.summary.open}</span>}</button>)}</div>
      {tab !== "disc" ? <>
        {list.error && <ErrorBox text={list.error} retry={list.reload} />}
        <Card>{list.loading && !list.data ? <Spinner /> : (
          <Paged rows={list.data ?? []} resetKey={tab}>{(rows) => <Table head={["Invoice", "Dispatched", "Status", { t: "Sent", right: true }, { t: "Counted in", right: true }, "Open issues", ""]} empty={!list.data?.length}>
            {rows.map((t) => <tr key={t.id}><Td className="font-semibold">{t.invoiceNo}<div className="text-xs font-normal text-outline">by {t.dispatchedByName ?? "warehouse"}</div></Td><Td className="text-xs">{fmtDateTime(t.dispatchedAt)}{t.dispatchNote && <div className="text-outline">{t.dispatchNote}</div>}</Td><Td><Badge tone={TONE[t.status]}>{t.status.replace(/_/g, " ")}</Badge></Td><Td right>{t.sentPieces}</Td><Td right>{t.receivedPieces}</Td><Td>{t.openDiscrepancies ? <Badge tone="red">{t.openDiscrepancies}</Badge> : "—"}</Td>
              <Td className="text-right"><Button size="sm" variant={t.status === "DISPATCHED" || t.status === "PARTIALLY_RECEIVED" ? "primary" : "ghost"} onClick={() => setOpenId(t.id)}>{t.status === "DISPATCHED" || t.status === "PARTIALLY_RECEIVED" ? (p.canReceive ? "Count in" : "View") : "View"}</Button></Td></tr>)}
          </Table>}</Paged>)}</Card></> : <Discrepancies data={disc.data} loading={disc.loading} error={disc.error} reload={disc.reload} canResolve={p.canResolveDiscrepancy} />}
      {openId && <Detail id={openId} canReceive={p.canReceive} onClose={() => { setOpenId(null); list.reload(); disc.reload(); }} />}
    </>
  );
}

function Detail({ id, canReceive, onClose }: { id: string; canReceive: boolean; onClose: () => void }) {
  const d = useLoad(() => get<any>(rs(`/transfers/${id}`)), [id]);
  const [lines, setLines] = useState<Record<number, L>>({}); const [isFinal, setFinal] = useState(false); const [note, setNote] = useState(""); const [busy, setBusy] = useState(false); const [k] = useState(key);
  const t = d.data?.transfer; const receivable = canReceive && t && ["DISPATCHED", "PARTIALLY_RECEIVED"].includes(t.status);
  const got = (i: number) => (d.data?.receipts ?? []).reduce((a: number, r: any) => a + (r.lines ?? []).filter((l: any) => l.lineIndex === i).reduce((x: number, l: any) => x + l.good + l.damaged, 0), 0);
  const L0 = (i: number, suggested: string | null): L => lines[i] ?? { good: "", damaged: "", wrong: "", reason: "", photos: [], stockItemId: suggested ?? "" };
  const set = (i: number, sug: string | null, patch: Partial<L>) => setLines({ ...lines, [i]: { ...L0(i, sug), ...patch } });
  const submit = async () => {
    setBusy(true);
    try {
      const body = { idempotencyKey: k, isFinal, note, lines: (t.items as any[]).map((it) => { const l = L0(it.lineIndex, it.suggestedStockItemId); return { lineIndex: it.lineIndex, good: Number(l.good) || 0, damaged: Number(l.damaged) || 0, wrong: Number(l.wrong) || 0, reason: l.reason, evidenceUrls: l.photos, stockItemId: l.stockItemId || undefined }; }) };
      const r = await post<any>(rs(`/transfers/${id}/receive`), body); toast.ok(r.discrepancies?.length ? `Counted in. ${r.discrepancies.length} discrepancy recorded.` : "Counted in"); onClose();
    } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); }
  };
  return (
    <Modal wide open onClose={onClose} title={t ? `${t.invoiceNo} · ${t.status.replace(/_/g, " ")}` : "Transfer"} footer={<><Button variant="ghost" onClick={onClose}>Close</Button>{receivable && <Button loading={busy} onClick={submit}>Confirm what arrived</Button>}</>}>
      {!t ? <Spinner /> : <div className="space-y-4">
        <p className="text-sm text-ink-variant">Prepared by {t.createdByName}{t.approvedByName && <> · approved by {t.approvedByName}</>} · dispatched {fmtDateTime(t.dispatchedAt)} by {t.dispatchedByName ?? "the warehouse"}. The quantities sent below cannot change.</p>
        <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left text-xs text-outline"><th className="py-1">Item</th><th className="text-right">Sent</th><th className="text-right">Counted in</th>{receivable && <><th>Good</th><th>Damaged</th><th>Wrong</th></>}</tr></thead>
          <tbody>{t.items.map((it: any) => { const l = L0(it.lineIndex, it.suggestedStockItemId); const need = receivable && (Number(l.damaged) > 0 || Number(l.wrong) > 0);
            return <><tr key={it.lineIndex} className="border-t border-gray-100 align-top"><td className="py-2 font-semibold">{it.name}<div className="text-xs font-normal text-outline">{it.unit} · {nairaText(it.unitPrice)} each</div></td><td className="text-right">{it.dispatched}</td><td className="text-right">{got(it.lineIndex)}</td>
              {receivable && <>{(["good", "damaged", "wrong"] as const).map((f) => <td key={f} className="px-1"><Input type="number" min={0} step="any" className="w-20" value={l[f]} onChange={(e) => set(it.lineIndex, it.suggestedStockItemId, { [f]: e.target.value })} /></td>)}</>}</tr>
              {receivable && <tr key={it.lineIndex + "x"}><td colSpan={6} className="pb-3"><div className="grid gap-2 sm:grid-cols-2"><Field label="Goes into your stock item"><Select value={l.stockItemId} onChange={(e) => set(it.lineIndex, it.suggestedStockItemId, { stockItemId: e.target.value })}><option value="">Choose…</option>{d.data.stockItems.map((s: any) => <option key={s.id} value={s.id}>{s.name} ({s.unit})</option>)}</Select></Field>
                <Field label={need ? "Why it differs (required)" : "Note if different"}><Input value={l.reason} onChange={(e) => set(it.lineIndex, it.suggestedStockItemId, { reason: e.target.value })} /></Field></div>{need && <div className="mt-2"><EvidenceInput urls={l.photos} onChange={(photos) => set(it.lineIndex, it.suggestedStockItemId, { photos })} /><p className="mt-1 text-xs text-ink-variant">A photo is required for damaged or wrong goods.</p></div>}</td></tr>}</>; })}</tbody></table></div>
        {receivable && <><label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={isFinal} onChange={(e) => setFinal(e.target.checked)} /><span>Nothing more is coming for this transfer. <span className="text-ink-variant">Anything not counted in is recorded as a shortage. Leave unticked for a partial delivery.</span></span></label><Field label="Note (optional)"><Input value={note} onChange={(e) => setNote(e.target.value)} /></Field></>}
        {d.data.receipts.length > 0 && <div><h3 className="mb-1 text-sm font-bold">Receipts so far</h3><ul className="space-y-1 text-xs text-ink-variant">{d.data.receipts.map((r: any) => <li key={r.id}>{r.receiptNo} · {fmtDateTime(r.receivedAt)} · {r.receivedByName}{r.isFinal && " · marked complete"}</li>)}</ul></div>}
        {d.data.discrepancies.length > 0 && <div><h3 className="mb-1 text-sm font-bold">Discrepancies</h3><ul className="space-y-1 text-sm">{d.data.discrepancies.map((x: any) => <li key={x.id}><Badge tone={DTONE[x.type]}>{x.type.replace(/_/g, " ")}</Badge> {x.itemName}: {x.qty} {x.unit} · {x.status === "OPEN" ? "open" : `${x.resolution?.replace(/_/g, " ").toLowerCase()}`}</li>)}</ul></div>}
      </div>}
    </Modal>
  );
}

function Discrepancies({ data, loading, error, reload, canResolve }: { data: any; loading: boolean; error: string | null; reload: () => void; canResolve: boolean }) {
  const [r, setR] = useState<any>(null); const [res, setRes] = useState("ACCEPTED"); const [note, setNote] = useState(""); const [busy, setBusy] = useState(false);
  const save = async () => { setBusy(true); try { await post(rs(`/transfers/discrepancies/${r.id}/resolve`), { resolution: res, note }); toast.ok("Resolved"); setR(null); setNote(""); reload(); } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); } };
  return (<>
    {error && <ErrorBox text={error} retry={reload} />}
    {data && <p className="mb-3 text-sm text-ink-variant"><b>{data.summary.open}</b> open{data.summary.openValue > 0 && <> worth {nairaText(data.summary.openValue)}</>} · {data.summary.resolved} resolved{data.summary.oldestOpenDays > 0 && <> · oldest open {data.summary.oldestOpenDays} days</>}</p>}
    <Card>{loading && !data ? <Spinner /> : (
      <Paged rows={data?.rows ?? []}>{(rows: any[]) => <Table head={["Transfer", "Item", "Kind", { t: "Qty", right: true }, { t: "Value", right: true }, "Why", "Status", ""]} empty={!data?.rows.length}>
        {rows.map((x: any) => <tr key={x.id}><Td className="text-xs">{x.transferRef}<div className="text-outline">{fmtDateTime(x.createdAt)}</div></Td><Td className="font-semibold">{x.itemName}</Td><Td><Badge tone={DTONE[x.type]}>{x.type.replace(/_/g, " ")}</Badge></Td><Td right>{x.qty} {x.unit}</Td><Td right>{nairaText(x.value ?? 0)}</Td>
          <Td className="max-w-[240px] text-xs">{x.reason}{x.evidenceUrls?.map((u: string) => <a key={u} href={u} target="_blank" rel="noreferrer" className="ml-2 text-brand-700 underline">photo</a>)}</Td>
          <Td>{x.status === "OPEN" ? <Badge tone="red">Open</Badge> : <><Badge tone="green">{x.resolution?.replace(/_/g, " ")}</Badge><div className="text-xs text-outline">{x.resolvedByName}{x.resolutionNote ? ` · ${x.resolutionNote}` : ""}</div></>}</Td>
          <Td className="text-right">{x.status === "OPEN" && canResolve && <Button size="sm" onClick={() => { setR(x); setRes("ACCEPTED"); }}>Resolve</Button>}</Td></tr>)}
      </Table>}</Paged>)}</Card>
    <Modal open={!!r} onClose={() => setR(null)} title="Resolve discrepancy" footer={<><Button variant="ghost" onClick={() => setR(null)}>Cancel</Button><Button loading={busy} disabled={note.trim().length < 3} onClick={save}>Resolve</Button></>}>
      {r && <div className="space-y-3"><p className="text-sm">{r.type.replace(/_/g, " ").toLowerCase()}: <b>{r.qty} {r.unit} of {r.itemName}</b> on {r.transferRef}. Resolving records the outcome only. It never moves stock.</p>
        <Field label="Outcome"><Select value={res} onChange={(e) => setRes(e.target.value)}><option value="ACCEPTED">Accepted (no further action)</option><option value="CREDIT_DUE">Credit due from the warehouse</option><option value="RESEND">Warehouse to resend</option><option value="RETURNED">Returned to the warehouse</option><option value="WRITTEN_OFF">Written off</option></Select></Field>
        <Field label="Note"><Input value={note} onChange={(e) => setNote(e.target.value)} /></Field></div>}
    </Modal>
  </>);
}
