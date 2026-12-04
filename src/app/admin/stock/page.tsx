"use client";
import { useState } from "react";
import Link from "next/link";
import { ImagePlus, Plus, Pencil, Archive, Search, MinusCircle, Trash2, FilePlus2, Scale, History } from "lucide-react";
import { get, post, put, del, upload, rs } from "@/lib/api";
import { friendlyError } from "@/lib/errors";
import { useLoad } from "@/lib/useLoad";
import { useAuth } from "@/store/auth";
import { toast } from "@/store/toast";
import { Badge, Button, Card, ErrorBox, Field, Input, Modal, PageHeader, Select, Spinner, Table, Td, Textarea } from "@/components/ui";
import { EvidenceInput } from "@/components/EvidenceInput";
import { Pagination, usePaged } from "@/components/Pagination";
import { LOSS_OPTIONS, type StockItem } from "@/lib/types";

type Act = { kind: "usage" | "wastage" | "request" | "adjust"; s: StockItem } | null;
const newKey = () => `k${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
export default function Stock() {
  const { me } = useAuth(); const p = me!.policy; const money = p.reportScope === "FULL";
  const [archived, setArchived] = useState(false);
  const { data, loading, error, reload } = useLoad(() => get<StockItem[]>(rs("/stock"), archived ? { archived: 1 } : undefined), [archived]);
  const [edit, setEdit] = useState<(Partial<StockItem> & { qty?: number }) | null>(null); const [act, setAct] = useState<Act>(null); const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ qty: "", reason: "", category: "PREPARATION_WASTE", photos: [] as string[], key: newKey() });
  const [sq, setSq] = useState(""); const [sug, setSug] = useState<any[] | null>(null); const [q, setQ] = useState("");
  const openAct = (kind: NonNullable<Act>["kind"], s: StockItem) => { setF({ qty: "", reason: "", category: "PREPARATION_WASTE", photos: [], key: newKey() }); setAct({ kind, s }); };
  const run = async (fn: () => Promise<unknown>, ok: string, after?: () => void) => { setBusy(true); try { await fn(); toast.ok(ok); after?.(); reload(); } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); } };
  const save = () => edit && run(async () => {
    const b: any = { name: edit.name, unit: edit.unit ?? "pcs", lowAt: edit.lowAt ?? 0, sku: edit.sku ?? "", image: edit.image ?? "", category: edit.category ?? "", warehouseProductId: edit.warehouseProductId ?? "", unitsPerPiece: edit.unitsPerPiece ?? "", costPerUnit: edit.costPerUnit ?? "" };
    if (!edit.id && p.canApproveAdjustment && edit.qty) b.qty = edit.qty;
    edit.id ? await put(rs(`/stock/${edit.id}`), b) : await post(rs("/stock"), b);
  }, "Saved", () => { setEdit(null); setSug(null); });
  const submit = () => act && run(async () => {
    const id = act.s.id; const body = { qty: Number(f.qty), reason: f.reason, evidenceUrls: f.photos, idempotencyKey: f.key };
    if (act.kind === "usage") await post(rs(`/stock/${id}/usage`), body);
    else if (act.kind === "wastage") await post(rs(`/stock/${id}/wastage`), { ...body, category: f.category });
    else if (act.kind === "request") await post(rs("/stock/adjustment-requests"), { itemId: id, delta: Number(f.qty), reason: f.reason, evidenceUrls: f.photos });
    else await post(rs(`/stock/${id}/adjust`), { delta: Number(f.qty), reason: f.reason, evidenceUrls: f.photos, idempotencyKey: f.key });
  }, act.kind === "request" ? "Request sent to the owner" : "Recorded", () => setAct(null));
  const archive = (s: StockItem) => { if (!confirm(`${s.name}: items with history are archived, not deleted. Continue?`)) return; run(() => del(rs(`/stock/${s.id}`)), "Done"); };
  const restore = (s: StockItem) => run(() => put(rs(`/stock/${s.id}`), { isActive: true }), "Restored");
  const search = async () => { try { setSug(await get<any[]>(rs("/suggestions"), { q: sq, limit: 8 })); } catch (e) { toast.err(friendlyError(e)); } };
  const rows = (data ?? []).filter((s) => !q || s.name.toLowerCase().includes(q.toLowerCase()) || (s.sku ?? "").toLowerCase().includes(q.toLowerCase()));
  const pg = usePaged(rows, 25, `${q}|${archived}`);
  const pickPhoto = async (f?: File) => { if (!f || !edit) return; const fd = new FormData(); fd.append("file", f); try { const r = await upload<{ url: string }>(rs("/stock/image"), fd); setEdit((x) => (x ? { ...x, image: r.url } : x)); } catch (e) { toast.err(friendlyError(e)); } };
  const signed = act?.kind === "request" || act?.kind === "adjust";
  const valid = f.qty !== "" && Number(f.qty) !== 0 && (act?.kind === "usage" || f.reason.trim().length >= (signed ? 10 : 3));
  return (
    <>
      <PageHeader title="Restaurant stock" sub="The restaurant's own stock. It only changes through a delivery you count in, usage, wastage or an approved correction." actions={<div className="flex gap-2">{p.canViewStock && <Link href="/admin/stock/movements/"><Button variant="ghost"><History className="h-4 w-4" />History</Button></Link>}{p.canEditStock && <Button onClick={() => setEdit({ unit: "pcs", qty: 0, lowAt: 0 })}><Plus className="h-4 w-4" />Add stock item</Button>}</div>} />
      {error && <ErrorBox text={error} retry={reload} />}
      <div className="mb-3 flex flex-wrap items-center gap-3"><div className="relative max-w-xs flex-1"><Search className="absolute left-3 top-2.5 h-4 w-4 text-outline" /><Input className="pl-9" placeholder="Search stock" value={q} onChange={(e) => setQ(e.target.value)} /></div>{p.canEditStock && <label className="flex items-center gap-2 text-sm text-ink-variant"><input type="checkbox" checked={archived} onChange={(e) => setArchived(e.target.checked)} />Show archived</label>}</div>
      <Card>{loading && !data ? <Spinner /> : (
        <Table head={["Item", { t: "In stock", right: true }, { t: "Low at", right: true }, ...(money ? [{ t: "Cost / unit", right: true }] : []), "Status", ""]} empty={!rows.length}>
          {pg.slice.map((s) => { const low = s.qty <= s.lowAt; const off = s.isActive === false; return <tr key={s.id} className={off ? "opacity-60" : ""}>
            <Td className="font-semibold"><span className="flex items-center gap-3">{/* eslint-disable-next-line @next/next/no-img-element */}{s.image ? <img src={s.image} alt="" loading="lazy" className="h-10 w-10 shrink-0 rounded-lg object-cover" /> : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-low text-sm font-bold text-outline">{s.name.charAt(0).toUpperCase()}</span>}<span className="min-w-0">{s.name}{s.sku && <span className="block text-xs font-normal text-outline">{s.sku}</span>}</span></span></Td><Td right>{s.qty} {s.unit}</Td><Td right>{s.lowAt}</Td>
            {money && <Td right>{s.costPerUnit != null ? s.costPerUnit.toLocaleString() : "—"}</Td>}
            <Td>{off ? <Badge>Archived</Badge> : <Badge tone={s.qty === 0 ? "red" : low ? "amber" : "green"}>{s.qty === 0 ? "Out" : low ? "Low" : "OK"}</Badge>}</Td>
            <Td className="text-right whitespace-nowrap">{off ? (p.canEditStock && <button className="rounded px-2 py-1 text-sm text-brand-700 hover:bg-gray-100" onClick={() => restore(s)}>Restore</button>) : <>
              {p.canRecordUsage && <button title="Record usage" aria-label="Record usage" onClick={() => openAct("usage", s)} className="rounded p-1.5 hover:bg-gray-100"><MinusCircle className="h-4 w-4" /></button>}
              {p.canRecordWastage && <button title="Record wastage or loss" aria-label="Record wastage" onClick={() => openAct("wastage", s)} className="rounded p-1.5 hover:bg-gray-100"><Trash2 className="h-4 w-4" /></button>}
              {p.canRequestAdjustment && !p.canAdjustStock && <button title="Ask the owner to correct the quantity" aria-label="Request correction" onClick={() => openAct("request", s)} className="rounded p-1.5 hover:bg-gray-100"><FilePlus2 className="h-4 w-4" /></button>}
              {p.canAdjustStock && <button title="Correct the quantity (owner)" aria-label="Correct quantity" onClick={() => openAct("adjust", s)} className="rounded p-1.5 hover:bg-gray-100"><Scale className="h-4 w-4" /></button>}
              {p.canEditStock && <><button aria-label="Edit" onClick={() => setEdit(s)} className="rounded p-1.5 hover:bg-gray-100"><Pencil className="h-4 w-4" /></button><button aria-label="Archive" onClick={() => archive(s)} className="rounded p-1.5 hover:bg-gray-100"><Archive className="h-4 w-4" /></button></>}</>}</Td></tr>; })}
        </Table>)}<Pagination page={pg.page} pages={pg.pages} total={pg.total} size={pg.size} onPage={pg.setPage} /></Card>

      <Modal open={!!edit} onClose={() => { setEdit(null); setSug(null); }} title={edit?.id ? "Edit stock item" : "Add stock item"} footer={<><Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button><Button loading={busy} onClick={save}>Save</Button></>}>
        {edit && <div className="space-y-3">
          {!edit.id && <div className="rounded-xl border border-brand-200 bg-brand-50 p-3"><p className="mb-1 text-sm font-semibold text-brand-800">Start from a warehouse product (optional)</p><p className="mb-2 text-xs text-brand-800/80">This only copies the name and details into your own list. Quantities are never shared or synced.</p>
            <div className="flex gap-2"><Input value={sq} onChange={(e) => setSq(e.target.value)} onKeyDown={(e) => e.key === "Enter" && search()} placeholder="Search warehouse products" /><Button variant="ghost" onClick={search}><Search className="h-4 w-4" /></Button></div>
            {sug && <ul className="mt-2 divide-y divide-brand-100 rounded-lg bg-white text-sm">{sug.length ? sug.map((s) => <li key={s.id}><button className="w-full px-3 py-2 text-left hover:bg-brand-50" onClick={() => { const pf = s.stockPrefill ?? {}; setEdit({ ...edit, name: edit.name || pf.name || s.name, sku: edit.sku ?? pf.sku, unit: pf.unit ?? edit.unit, unitsPerPiece: pf.unitsPerPiece ?? edit.unitsPerPiece, image: edit.image ?? pf.image ?? null, warehouseProductId: s.id }); setSug(null); setSq(""); }}>{s.name}<span className="ml-2 text-xs text-outline">{s.sku ?? s.barcode}</span></button></li>) : <li className="px-3 py-2 text-ink-variant">Nothing found.</li>}</ul>}</div>}
          <div className="flex items-center gap-3">{/* eslint-disable-next-line @next/next/no-img-element */}{edit.image ? <img src={edit.image} alt="" className="h-16 w-16 rounded-xl object-cover" /> : <span className="flex h-16 w-16 items-center justify-center rounded-xl bg-surface-low text-outline"><ImagePlus className="h-6 w-6" /></span>}<div><label className="cursor-pointer text-sm font-semibold text-brand-700 hover:underline">{edit.image ? "Change photo" : "Add a photo"}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => pickPhoto(e.target.files?.[0])} /></label>{edit.image && <button type="button" className="ml-3 text-xs text-ink-variant hover:underline" onClick={() => setEdit({ ...edit, image: null })}>Remove</button>}<p className="text-xs text-outline">JPG, PNG or WebP, up to 6 MB</p></div></div>
          <Field label="Name"><Input value={edit.name ?? ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></Field>
          <div className="grid grid-cols-3 gap-3"><Field label="Unit"><Input value={edit.unit ?? ""} onChange={(e) => setEdit({ ...edit, unit: e.target.value })} placeholder="kg, l, pcs" /></Field>
            <Field label="Low when at or below"><Input type="number" min={0} value={edit.lowAt ?? 0} onChange={(e) => setEdit({ ...edit, lowAt: Number(e.target.value) })} /></Field>
            <Field label="Cost per unit" hint="Optional"><Input type="number" min={0} value={edit.costPerUnit ?? ""} onChange={(e) => setEdit({ ...edit, costPerUnit: e.target.value === "" ? null : Number(e.target.value) })} /></Field></div>
          <div className="grid grid-cols-2 gap-3"><Field label="SKU" hint="Optional"><Input value={edit.sku ?? ""} onChange={(e) => setEdit({ ...edit, sku: e.target.value })} /></Field><Field label="Units per delivered piece" hint="A carton of 12 → 12"><Input type="number" min={0} step="any" value={edit.unitsPerPiece ?? ""} onChange={(e) => setEdit({ ...edit, unitsPerPiece: e.target.value === "" ? null : Number(e.target.value) })} /></Field></div>
          {!edit.id && (p.canApproveAdjustment ? <Field label="Opening quantity" hint="Owner only. Recorded in the history."><Input type="number" min={0} value={edit.qty ?? 0} onChange={(e) => setEdit({ ...edit, qty: Number(e.target.value) })} /></Field> : <p className="text-xs text-ink-variant">It starts at 0. Stock arrives through a counted delivery, or an adjustment the owner approves.</p>)}
        </div>}
      </Modal>

      <Modal open={!!act} onClose={() => setAct(null)} title={act ? ({ usage: "Record usage", wastage: "Record wastage or loss", request: "Ask for a correction", adjust: "Correct the quantity" }[act.kind] + ` · ${act.s.name}`) : ""} footer={<><Button variant="ghost" onClick={() => setAct(null)}>Cancel</Button><Button loading={busy} disabled={!valid} onClick={submit}>{act?.kind === "request" ? "Send request" : "Record"}</Button></>}>
        {act && <div className="space-y-3">
          <p className="text-sm text-ink-variant">In stock now: <b>{act.s.qty} {act.s.unit}</b>.{act.kind === "request" && " Nothing changes until the owner approves."}{act.kind === "adjust" && " This is recorded as an owner correction with your name."}</p>
          {act.kind === "wastage" && <Field label="What happened"><Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{LOSS_OPTIONS.map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}</Select></Field>}
          <Field label={signed ? `Change (${act.s.unit}): + to add, − to remove` : `Quantity (${act.s.unit})`}><Input type="number" step="any" autoFocus value={f.qty} onChange={(e) => setF({ ...f, qty: e.target.value })} /></Field>
          <Field label={act.kind === "usage" ? "Note (optional)" : "Why"} hint={act.kind === "request" || act.kind === "adjust" ? "A sentence, please" : act.kind === "wastage" ? "Large or unusual losses need a fuller explanation and a photo" : undefined}><Textarea rows={2} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></Field>
          {act.kind !== "usage" && <Field label="Photo" hint="Required for losses of high value"><EvidenceInput urls={f.photos} onChange={(photos) => setF({ ...f, photos })} /></Field>}
        </div>}
      </Modal>
    </>
  );
}
