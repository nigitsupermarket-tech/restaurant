"use client";
import { Pagination, usePaged } from "@/components/Pagination";
import { useState } from "react";
import { ShieldCheck, ShieldAlert, Flag } from "lucide-react";
import { get, post, rs } from "@/lib/api";
import { friendlyError } from "@/lib/errors";
import { useLoad } from "@/lib/useLoad";
import { fmtDateTime } from "@/lib/time";
import { useAuth } from "@/store/auth";
import { toast } from "@/store/toast";
import { Badge, Button, Card, ErrorBox, Field, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { MOVE_LABEL, type Movement, type StockItem } from "@/lib/types";

const TYPE_TONE: Record<string, any> = { RECEIPT: "green", CUSTOMER_RETURN: "green", USAGE: "gray", ADJUSTMENT: "amber", STOCKTAKE_VARIANCE: "amber", REVERSAL: "amber" };
export default function Movements() {
  const { me } = useAuth(); const p = me!.policy; const money = p.reportScope === "FULL";
  const [itemId, setItemId] = useState(""); const [type, setType] = useState("");
  const items = useLoad(() => get<StockItem[]>(rs("/stock"), { archived: 1 }), []);
  const { data, loading, error, reload } = useLoad(() => get<Movement[]>(rs("/stock/movements"), { ...(itemId && { itemId }), ...(type && { type }), limit: 300 }), [itemId, type]);
  const pg = usePaged(data ?? [], 25, `${itemId}`);
  const [audit, setAudit] = useState<any>(null); const [rev, setRev] = useState<Movement | null>(null); const [why, setWhy] = useState(""); const [busy, setBusy] = useState(false);
  const check = async () => { try { setAudit(await get(rs(`/stock/${itemId}/audit`))); } catch (e) { toast.err(friendlyError(e)); } };
  const reverse = async () => { if (!rev) return; setBusy(true); try { await post(rs(`/stock/movements/${rev.id}/reverse`), { reason: why }); toast.ok("Reversed. The original entry stays in the history."); setRev(null); setWhy(""); reload(); } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); } };
  return (
    <>
      <PageHeader crumb="Stock" title="Movement history" sub="Every change to stock, who made it, and why. Entries are never edited or deleted." />
      <Card className="mb-4 p-4"><div className="flex flex-wrap items-end gap-3">
        <Field label="Item"><Select value={itemId} onChange={(e) => { setItemId(e.target.value); setAudit(null); }}><option value="">All items</option>{(items.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
        <Field label="Kind"><Select value={type} onChange={(e) => setType(e.target.value)}><option value="">Everything</option>{Object.entries(MOVE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
        {itemId && <Button variant="ghost" onClick={check}><ShieldCheck className="h-4 w-4" />Check this item&apos;s history adds up</Button>}
      </div>
        {audit && <p className={`mt-3 flex items-center gap-2 text-sm ${audit.consistent ? "text-brand-700" : "text-error"}`}>{audit.consistent ? <ShieldCheck className="h-4 w-4" /> : <ShieldAlert className="h-4 w-4" />}{audit.consistent ? `${audit.movements} entries add up to the balance of ${audit.qty}.` : `Problems found: ${audit.problems.join(" · ")}`}</p>}
      </Card>
      {error && <ErrorBox text={error} retry={reload} />}
      <Card>{loading && !data ? <Spinner /> : (
        <Table head={["When", "Item", "Kind", { t: "Before", right: true }, { t: "Moved", right: true }, { t: "After", right: true }, ...(money ? [{ t: "Value", right: true }] : []), "By", "Why / reference", ""]} empty={!data?.length}>
          {pg.slice.map((m) => <tr key={m.id}>
            <Td className="whitespace-nowrap text-xs">{fmtDateTime(m.createdAt)}<div className="text-outline">{m.movementNo}</div></Td><Td className="font-semibold">{m.itemName}</Td>
            <Td><Badge tone={TYPE_TONE[m.type] ?? "red"}>{MOVE_LABEL[m.type] ?? m.type}</Badge></Td><Td right>{m.qtyBefore}</Td><Td right><b className={m.qty > 0 ? "text-brand-700" : "text-error"}>{m.qty > 0 ? "+" : ""}{m.qty}</b></Td><Td right>{m.qtyAfter}</Td>
            {money && <Td right>{m.value != null ? m.value.toLocaleString() : "—"}</Td>}
            <Td className="text-xs">{m.userName}{m.requestedByName && m.requestedByName !== m.userName && <div className="text-outline">asked by {m.requestedByName}</div>}{m.approvedByName && <div className="text-outline">approved by {m.approvedByName}</div>}</Td>
            <Td className="max-w-[260px] text-xs">{m.flagged && <Flag className="mr-1 inline h-3.5 w-3.5 text-amber-600" aria-label="Flagged" />}{m.reason}{m.flagNote && <div className="text-amber-700">{m.flagNote}</div>}{m.refNo && <div className="text-outline">{m.refType} {m.refNo}</div>}{m.evidenceUrls?.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer" className="mr-2 text-brand-700 underline">photo</a>)}</Td>
            <Td>{p.canApproveAdjustment && !["REVERSAL"].includes(m.type) && m.refType !== "ORDER" && <button className="text-xs text-brand-700 hover:underline" onClick={() => { setRev(m); setWhy(""); }}>Reverse</button>}</Td></tr>)}
        </Table>)}<Pagination page={pg.page} pages={pg.pages} total={pg.total} size={pg.size} onPage={pg.setPage} /></Card>
      <Modal open={!!rev} onClose={() => setRev(null)} title="Reverse this entry" footer={<><Button variant="ghost" onClick={() => setRev(null)}>Cancel</Button><Button loading={busy} disabled={why.trim().length < 3} onClick={reverse}>Reverse</Button></>}>
        {rev && <div className="space-y-3"><p className="text-sm">{MOVE_LABEL[rev.type]} of <b>{rev.qty} {rev.unit}</b> on {rev.itemName}. A new opposite entry is added; this one stays in the history.</p><Field label="Why"><Input autoFocus value={why} onChange={(e) => setWhy(e.target.value)} /></Field></div>}
      </Modal>
    </>
  );
}
