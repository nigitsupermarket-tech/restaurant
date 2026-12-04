"use client";
import { Pagination, usePaged } from "@/components/Pagination";
import { useState } from "react";
import { get, post, rs } from "@/lib/api";
import { friendlyError } from "@/lib/errors";
import { useLoad } from "@/lib/useLoad";
import { fmtDateTime } from "@/lib/time";
import { useAuth } from "@/store/auth";
import { toast } from "@/store/toast";
import { Badge, Button, Card, ErrorBox, Field, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";

const TONE: Record<string, any> = { PENDING: "amber", APPROVED: "green", REJECTED: "red", CANCELLED: "gray" };
export default function Requests() {
  const { me } = useAuth(); const p = me!.policy; const [status, setStatus] = useState("PENDING");
  const { data, loading, error, reload } = useLoad(() => get<any[]>(rs("/stock/adjustment-requests"), status ? { status } : undefined), [status]);
  const pg = usePaged(data ?? [], 25, status);
  const [dec, setDec] = useState<{ r: any; ok: boolean } | null>(null); const [note, setNote] = useState(""); const [busy, setBusy] = useState(false);
  const decide = async () => { if (!dec) return; setBusy(true); try { await post(rs(`/stock/adjustment-requests/${dec.r.id}/${dec.ok ? "approve" : "reject"}`), { note }); toast.ok(dec.ok ? "Approved and applied" : "Rejected"); setDec(null); setNote(""); reload(); } catch (e) { toast.err(friendlyError(e)); reload(); } finally { setBusy(false); } };
  const cancel = async (r: any) => { try { await post(rs(`/stock/adjustment-requests/${r.id}/cancel`)); reload(); } catch (e) { toast.err(friendlyError(e)); } };
  return (
    <>
      <PageHeader crumb="Stock" title="Adjustment requests" sub={p.canApproveAdjustment ? "Staff ask; you decide. Nothing changes until you approve." : "Ask the owner to correct a quantity. Nothing changes until it is approved."} actions={<Select value={status} onChange={(e) => setStatus(e.target.value)}><option value="PENDING">Waiting</option><option value="APPROVED">Approved</option><option value="REJECTED">Rejected</option><option value="">All</option></Select>} />
      {error && <ErrorBox text={error} retry={reload} />}
      <Card>{loading && !data ? <Spinner /> : (
        <Table head={["Requested", "Item", { t: "Change", right: true }, "Why", "By", "Status", ""]} empty={!data?.length}>
          {pg.slice.map((r) => <tr key={r.id}><Td className="whitespace-nowrap text-xs">{fmtDateTime(r.createdAt)}<div className="text-outline">{r.number}</div></Td><Td className="font-semibold">{r.itemName}</Td>
            <Td right><b className={r.delta > 0 ? "text-brand-700" : "text-error"}>{r.delta > 0 ? "+" : ""}{r.delta}</b> {r.unit}</Td>
            <Td className="max-w-[300px] text-xs">{r.reason}{r.evidenceUrls?.map((u: string) => <a key={u} href={u} target="_blank" rel="noreferrer" className="ml-2 text-brand-700 underline">photo</a>)}{r.reviewedByName && <div className="text-outline">{r.reviewNote ? `“${r.reviewNote}” · ` : ""}{r.reviewedByName}</div>}</Td>
            <Td className="text-xs">{r.requestedByName}</Td><Td><Badge tone={TONE[r.status]}>{r.status}</Badge></Td>
            <Td className="whitespace-nowrap text-right">{r.status === "PENDING" && <>{p.canApproveAdjustment && r.requestedBy !== me!.id && <><Button size="sm" onClick={() => { setDec({ r, ok: true }); setNote(""); }}>Approve</Button> <Button size="sm" variant="ghost" onClick={() => { setDec({ r, ok: false }); setNote(""); }}>Reject</Button></>}{r.requestedBy === me!.id && <Button size="sm" variant="ghost" onClick={() => cancel(r)}>Withdraw</Button>}{p.canApproveAdjustment && r.requestedBy === me!.id && <span className="text-xs text-outline">your own request: use “Correct quantity” on the stock page</span>}</>}</Td></tr>)}
        </Table>)}<Pagination page={pg.page} pages={pg.pages} total={pg.total} size={pg.size} onPage={pg.setPage} /></Card>
      <Modal open={!!dec} onClose={() => setDec(null)} title={dec?.ok ? "Approve this request" : "Reject this request"} footer={<><Button variant="ghost" onClick={() => setDec(null)}>Cancel</Button><Button loading={busy} onClick={decide} disabled={!dec?.ok && note.trim().length < 3}>{dec?.ok ? "Approve and apply" : "Reject"}</Button></>}>
        {dec && <div className="space-y-3"><p className="text-sm"><b>{dec.r.itemName}</b>: {dec.r.delta > 0 ? "+" : ""}{dec.r.delta} {dec.r.unit}. “{dec.r.reason}” (asked by {dec.r.requestedByName})</p><Field label={dec.ok ? "Note (optional)" : "Why not"}><Input value={note} onChange={(e) => setNote(e.target.value)} /></Field></div>}
      </Modal>
    </>
  );
}
