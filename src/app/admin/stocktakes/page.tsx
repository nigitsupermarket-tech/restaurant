"use client";
import { Pagination, usePaged } from "@/components/Pagination";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Plus, EyeOff } from "lucide-react";
import { get, post, rs } from "@/lib/api";
import { friendlyError } from "@/lib/errors";
import { useLoad } from "@/lib/useLoad";
import { fmtDateTime } from "@/lib/time";
import { useAuth } from "@/store/auth";
import { toast } from "@/store/toast";
import { Badge, Button, Card, ErrorBox, Field, Input, Modal, PageHeader, Spinner, Table, Td } from "@/components/ui";

const TONE: Record<string, any> = { OPEN: "amber", SUBMITTED: "amber", APPROVED: "green", CANCELLED: "gray" };
export default function Page() { return <Suspense fallback={<Spinner />}><Inner /></Suspense>; }
function Inner() { const id = useSearchParams().get("id"); return id ? <Detail id={id} /> : <List />; }

function List() {
  const { me } = useAuth(); const p = me!.policy;
  const { data, loading, error, reload } = useLoad(() => get<any[]>(rs("/stocktakes")), []);
  const pg = usePaged(data ?? [], 25, "");
  const [mk, setMk] = useState<{ title: string; blind: boolean; assigned: string[] } | null>(null); const [busy, setBusy] = useState(false);
  const counters = useLoad(() => (p.canStocktake ? get<any[]>(rs("/stocktakes/counters")) : Promise.resolve([])), []);
  const start = async () => { if (!mk) return; setBusy(true); try { const s = await post<any>(rs("/stocktakes"), { title: mk.title, blind: mk.blind, assignedTo: mk.assigned }); toast.ok("Stocktake started"); location.href = `/admin/stocktakes/?id=${s.id}`; } catch (e) { toast.err(friendlyError(e)); setBusy(false); } };
  return (<>
    <PageHeader title="Stocktakes" sub="Count what is on the shelf. The count never overwrites the system figure; a difference is explained, approved and then recorded." actions={p.canStocktake ? <Button onClick={() => setMk({ title: "", blind: true, assigned: [] })}><Plus className="h-4 w-4" />New stocktake</Button> : undefined} />
    {error && <ErrorBox text={error} retry={reload} />}
    <Card>{loading && !data ? <Spinner /> : (
      <Table head={["Number", "Title", "Status", "Counters", { t: "Counted", right: true }, "Started", ""]} empty={!data?.length}>
        {pg.slice.map((s) => <tr key={s.id}><Td className="font-semibold">{s.number}</Td><Td>{s.title}{s.blind && <EyeOff className="ml-1.5 inline h-3.5 w-3.5 text-outline" aria-label="Blind count" />}</Td><Td><Badge tone={TONE[s.status]}>{s.status}</Badge></Td><Td className="text-xs">{(s.assignedTo ?? []).map((a: any) => a.name).join(", ") || "Anyone with access"}</Td><Td right>{s.counted}/{s.lines}</Td><Td className="text-xs">{fmtDateTime(s.createdAt)}<div className="text-outline">{s.createdByName}</div></Td><Td className="text-right"><Link href={`/admin/stocktakes/?id=${s.id}`}><Button size="sm" variant="ghost">Open</Button></Link></Td></tr>)}
      </Table>)}<Pagination page={pg.page} pages={pg.pages} total={pg.total} size={pg.size} onPage={pg.setPage} /></Card>
    <Modal open={!!mk} onClose={() => setMk(null)} title="New stocktake" footer={<><Button variant="ghost" onClick={() => setMk(null)}>Cancel</Button><Button loading={busy} onClick={start}>Start</Button></>}>
      {mk && <div className="space-y-3"><Field label="Title" hint="Optional"><Input value={mk.title} onChange={(e) => setMk({ ...mk, title: e.target.value })} placeholder="Weekly count" /></Field>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={mk.blind} onChange={(e) => setMk({ ...mk, blind: e.target.checked })} /><span>Blind count <span className="text-ink-variant">· counters do not see the expected quantity until they submit</span></span></label>
        <Field label="Who counts" hint="Only the people you tick. Leave empty to allow managers only."><div className="space-y-1">{(counters.data ?? []).map((c: any) => <label key={c.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={mk.assigned.includes(c.id)} onChange={(e) => setMk({ ...mk, assigned: e.target.checked ? [...mk.assigned, c.id] : mk.assigned.filter((x) => x !== c.id) })} />{c.name} <span className="text-xs text-outline">{c.role.toLowerCase()}</span></label>)}</div></Field></div>}
    </Modal>
  </>);
}

function Detail({ id }: { id: string }) {
  const { me } = useAuth(); const p = me!.policy;
  const { data: s, loading, error, reload } = useLoad(() => get<any>(rs(`/stocktakes/${id}`)), [id]);
  const [vals, setVals] = useState<Record<string, { qty?: string; why?: string }>>({}); const [busy, setBusy] = useState<string | null>(null); const [note, setNote] = useState(""); const [ap, setAp] = useState(false);
  const act = async (name: string, fn: () => Promise<unknown>, ok: string) => { setBusy(name); try { await fn(); toast.ok(ok); await reload(); } catch (e) { toast.err(friendlyError(e)); reload(); } finally { setBusy(null); } };
  if (error) return <ErrorBox text={error} retry={reload} />; if (!s) return <Spinner />;
  const mine = (s.assignedTo ?? []).some((a: any) => a.id === me!.id); const canCount = s.status === "OPEN" && (p.canStocktake || mine) && p.canCount; const lines: any[] = s.lines;
  const withVar = lines.filter((l) => l.variance != null && l.variance !== 0); const uncounted = lines.filter((l) => l.countedQty == null).length;
  return (<>
    <PageHeader crumb="Stocktakes" title={`${s.number} · ${s.title}`} sub={`${s.status}${s.blind && s.status === "OPEN" ? " · blind count" : ""} · started by ${s.createdByName}${s.approvedByName ? ` · approved by ${s.approvedByName}` : ""}`}
      actions={<div className="flex gap-2">{s.status === "OPEN" && canCount && <Button loading={busy === "submit"} disabled={uncounted > 0} onClick={() => act("submit", () => post(rs(`/stocktakes/${id}/submit`)), "Submitted for approval")}>Submit{uncounted > 0 ? ` (${uncounted} left)` : ""}</Button>}
        {s.status === "SUBMITTED" && p.canStocktake && <Button onClick={() => setAp(true)}>Review and approve</Button>}{["OPEN", "SUBMITTED"].includes(s.status) && p.canStocktake && <Button variant="ghost" loading={busy === "cancel"} onClick={() => confirm("Cancel this stocktake? Counts are kept but nothing is posted.") && act("cancel", () => post(rs(`/stocktakes/${id}/cancel`)), "Cancelled")}>Cancel</Button>}</div>} />
    {s.approvalNote && <p className="mb-3 text-sm text-ink-variant">Approval note: {s.approvalNote}</p>}
    <Card><Table head={["Item", { t: "Expected", right: true }, { t: "Counted", right: true }, { t: "Difference", right: true }, "Explanation", ""]} empty={!lines.length}>
      {lines.map((l) => { const v = vals[l.stockItemId] ?? {}; const diff = l.variance;
        return <tr key={l.stockItemId}><Td className="font-semibold">{l.name}<div className="text-xs font-normal text-outline">{l.unit}</div>{s.status !== "OPEN" && l.breakdown && <div className="text-xs font-normal text-outline">opening {l.breakdown.opening} + in {l.breakdown.receipts + l.breakdown.returns} − used {l.breakdown.usage} − lost {l.breakdown.losses}{l.breakdown.corrections ? ` ± ${l.breakdown.corrections}` : ""}</div>}</Td>
          <Td right>{l.expected == null ? <span className="text-outline" title="Hidden until the count is submitted">hidden</span> : l.expected}</Td>
          <Td right>{canCount ? <div className="flex items-center justify-end gap-1"><Input type="number" min={0} step="any" className="w-24" placeholder={l.countedQty != null ? String(l.countedQty) : "Count"} value={v.qty ?? ""} onChange={(e) => setVals({ ...vals, [l.stockItemId]: { ...v, qty: e.target.value } })} /><Button size="sm" variant="ghost" disabled={v.qty === undefined || v.qty === ""} loading={busy === l.stockItemId} onClick={() => act(l.stockItemId, async () => { await post(rs(`/stocktakes/${id}/count`), { stockItemId: l.stockItemId, qty: Number(v.qty) }); setVals({ ...vals, [l.stockItemId]: { ...v, qty: "" } }); }, "Counted")}>Save</Button></div> : l.countedQty ?? "—"}{l.countedQty != null && canCount && <div className="text-xs text-outline">last: {l.countedQty} by {l.countedByName}{l.countLog?.length > 1 ? ` · ${l.countLog.length} counts` : ""}</div>}</Td>
          <Td right>{diff == null || l.expected == null && s.status === "OPEN" ? "—" : <b className={diff === 0 ? "text-brand-700" : "text-error"}>{diff > 0 ? "+" : ""}{diff}</b>}</Td>
          <Td className="min-w-[220px]">{diff != null && diff !== 0 && s.status === "OPEN" && canCount ? <div className="flex gap-1"><Input placeholder="Why is it different?" defaultValue={l.explanation ?? ""} onChange={(e) => setVals({ ...vals, [l.stockItemId]: { ...v, why: e.target.value } })} /><Button size="sm" variant="ghost" onClick={() => act("e" + l.stockItemId, () => post(rs(`/stocktakes/${id}/explain`), { stockItemId: l.stockItemId, explanation: v.why ?? l.explanation ?? "" }), "Saved")}>Save</Button></div> : <span className="text-xs">{l.explanation}</span>}</Td><Td />
        </tr>; })}
    </Table></Card>
    <Modal open={ap} onClose={() => setAp(false)} title="Approve this stocktake" footer={<><Button variant="ghost" onClick={() => setAp(false)}>Cancel</Button><Button loading={busy === "approve"} onClick={() => act("approve", async () => { await post(rs(`/stocktakes/${id}/approve`), { note }); setAp(false); }, "Approved. Variances are in the stock history.")}>Approve and post</Button></>}>
      <div className="space-y-3"><p className="text-sm">{withVar.length ? `${withVar.length} item${withVar.length > 1 ? "s differ" : " differs"} from the system. Approving records each difference as a stocktake-variance entry; the counts and explanations stay as they are.` : "Everything matches."}</p>
        <ul className="space-y-1 text-sm">{withVar.map((l) => <li key={l.stockItemId}>{l.name}: <b className={l.variance < 0 ? "text-error" : "text-brand-700"}>{l.variance > 0 ? "+" : ""}{l.variance} {l.unit}</b> · {l.explanation}</li>)}</ul>
        <Field label="Note (optional)"><Input value={note} onChange={(e) => setNote(e.target.value)} /></Field><p className="text-xs text-ink-variant">Large differences can only be approved by the owner.</p></div>
    </Modal>
  </>);
}
