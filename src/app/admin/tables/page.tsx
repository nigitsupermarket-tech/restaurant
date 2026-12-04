"use client";
import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, QrCode, Printer, RefreshCw } from "lucide-react";
import { get, post, put, del, rs, MASTER_TTL } from "@/lib/api";
import { friendlyError } from "@/lib/errors";
import { useLoad } from "@/lib/useLoad";
import { toast } from "@/store/toast";
import { useMenu } from "@/lib/useMenu";
import { customerUrl, staffUrl, qrPng } from "@/lib/qr";
import { QrCard, QrCardAuto, type QrKind } from "@/components/QrCards";
import { Badge, Button, Card, ErrorBox, Field, Input, Modal, PageHeader, Spinner, Table, Td } from "@/components/ui";

interface T { id: string; name: string; zone: string | null; seats: number | null; sortOrder: number; isActive: boolean; qrToken?: string | null }
type Sheet = { kinds: QrKind[]; tables: T[]; srcs: Record<string, string> };
export default function Tables() {
  const { data, loading, error, reload } = useLoad(() => get<T[]>(rs("/tables"), undefined, { ttl: MASTER_TTL }), [], "tables");
  const [edit, setEdit] = useState<Partial<T> | null>(null); const [busy, setBusy] = useState(false);
  const { site } = useMenu(); const [qr, setQr] = useState<T | null>(null); const [sheet, setSheet] = useState<Sheet | null>(null); const [rotating, setRotating] = useState(false);
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const links = (t: T) => ({ customer: t.qrToken ? customerUrl(origin, t.qrToken) : "", staff: staffUrl(origin, t.id) });

  /** Make every code first, show the sheet, then open the print dialog (so the page never prints half-empty cards). */
  const printCodes = async (tables: T[], kinds: QrKind[]) => {
    const list = tables.filter((t) => t.isActive && (t.qrToken || !kinds.includes("customer"))); if (!list.length) { toast.err("No tables to print"); return; }
    try {
      const srcs: Record<string, string> = {};
      await Promise.all(list.flatMap((t) => kinds.map(async (k) => { srcs[`${t.id}:${k}`] = await qrPng(k === "customer" ? links(t).customer : links(t).staff, 700); })));
      setSheet({ kinds, tables: list, srcs });
    } catch { toast.err("Could not make the QR codes"); }
  };
  useEffect(() => {
    if (!sheet) return;
    const done = () => setSheet(null); window.addEventListener("afterprint", done);
    const r = requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
    return () => { cancelAnimationFrame(r); window.removeEventListener("afterprint", done); };
  }, [sheet]);
  const rotate = async (t: T) => {
    if (!confirm(`Make a NEW customer QR code for ${t.name}?\n\nThe code already printed or stuck on this table will stop working straight away. Print and replace it.`)) return;
    setRotating(true);
    try { const r = await post<{ qrToken: string }>(rs(`/tables/${t.id}/qr`)); toast.ok("New customer code made. Print it and replace the old one."); setQr({ ...t, qrToken: r.qrToken }); reload(); }
    catch (e) { toast.err(friendlyError(e)); } finally { setRotating(false); }
  };
  const save = async () => {
    if (!edit) return; setBusy(true);
    try { const b = { name: edit.name, zone: edit.zone ?? "", seats: edit.seats ?? "", sortOrder: edit.sortOrder ?? 0, isActive: edit.isActive ?? true }; edit.id ? await put(rs(`/tables/${edit.id}`), b) : await post(rs("/tables"), b); setEdit(null); toast.ok("Saved"); reload(); }
    catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); }
  };
  const remove = async (t: T) => { if (!confirm(`Delete ${t.name}?`)) return; try { await del(rs(`/tables/${t.id}`)); reload(); } catch (e) { toast.err(friendlyError(e)); } };
  return (
    <>
      <div className="screen-only">
      <PageHeader title="Tables" sub="The tables waiters and the kitchen see on the floor screen" actions={<>
        <Button variant="ghost" disabled={!data?.length} onClick={() => data && printCodes(data, ["customer"])}><Printer className="h-4 w-4" />Print customer QR codes</Button>
        <Button variant="ghost" disabled={!data?.length} onClick={() => data && printCodes(data, ["staff"])}><Printer className="h-4 w-4" />Print staff QR codes</Button>
        <Button onClick={() => setEdit({ isActive: true, sortOrder: (data?.length ?? 0) + 1 })}><Plus className="h-4 w-4" />Add table</Button></>} />
      {error && <ErrorBox text={error} retry={reload} />}
      <Card>{loading && !data ? <Spinner /> : (
        <Table head={["Name", "Zone", "Seats", "Order", "Status", ""]} empty={!data?.length}>
          {data?.map((t) => <tr key={t.id}><Td className="font-semibold">{t.name}</Td><Td>{t.zone ?? "—"}</Td><Td>{t.seats ?? "—"}</Td><Td>{t.sortOrder}</Td><Td><Badge tone={t.isActive ? "green" : "gray"}>{t.isActive ? "In use" : "Switched off"}</Badge></Td>
            <Td className="text-right"><button aria-label={`QR codes for ${t.name}`} title="QR codes" onClick={() => setQr(t)} className="rounded p-1.5 hover:bg-gray-100"><QrCode className="h-4 w-4" /></button><button aria-label="Edit" onClick={() => setEdit(t)} className="rounded p-1.5 hover:bg-gray-100"><Pencil className="h-4 w-4" /></button><button aria-label="Delete" onClick={() => remove(t)} className="rounded p-1.5 text-error hover:bg-error-soft"><Trash2 className="h-4 w-4" /></button></Td></tr>)}
        </Table>)}</Card>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Edit table" : "Add table"} footer={<><Button variant="ghost" onClick={() => setEdit(null)}>Cancel</Button><Button loading={busy} onClick={save}>Save</Button></>}>
        {edit && <div className="space-y-3">
          <Field label="Name"><Input value={edit.name ?? ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} placeholder="Table 1" autoFocus /></Field>
          <div className="grid grid-cols-2 gap-3"><Field label="Zone" hint="Terrace, Indoor…"><Input value={edit.zone ?? ""} onChange={(e) => setEdit({ ...edit, zone: e.target.value })} /></Field>
            <Field label="Seats"><Input type="number" min={1} value={edit.seats ?? ""} onChange={(e) => setEdit({ ...edit, seats: e.target.value ? Number(e.target.value) : null })} /></Field></div>
          <Field label="Position on the floor" hint="Smaller numbers come first"><Input type="number" value={edit.sortOrder ?? 0} onChange={(e) => setEdit({ ...edit, sortOrder: Number(e.target.value) })} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={edit.isActive ?? true} onChange={(e) => setEdit({ ...edit, isActive: e.target.checked })} />In use</label>
        </div>}
      </Modal>
      <Modal open={!!qr} onClose={() => setQr(null)} title={qr ? `QR codes · ${qr.name}` : "QR codes"} wide
        footer={qr && <><Button variant="ghost" loading={rotating} onClick={() => rotate(qr)}><RefreshCw className="h-4 w-4" />New customer code</Button><Button onClick={() => printCodes([qr], ["customer", "staff"])}><Printer className="h-4 w-4" />Print both</Button></>}>
        {qr && <div className="grid gap-4 sm:grid-cols-2">
          {(["customer", "staff"] as QrKind[]).map((k) => (
            <div key={k}>
              <QrCardAuto kind={k} table={{ id: qr.id, name: qr.name, url: links(qr)[k] }} site={site} />
              <p className="mt-2 break-all text-[11px] text-ink-variant">{links(qr)[k]}</p>
              <p className="mt-1 text-xs text-ink-variant">{k === "customer" ? "For guests: stick it on the table. Opens the menu with an order button; no sign-in." : "For waiters and the kitchen: keep it behind the counter. Needs a staff sign-in."}</p>
            </div>))}
        </div>}
      </Modal>
      </div>
      {sheet && <div className="print-only">
        {sheet.kinds.map((k, ki) => (
          <div key={k} className="grid grid-cols-2 gap-4" style={ki > 0 ? { breakBefore: "page" } : undefined}>
            {sheet.tables.map((t) => <QrCard key={t.id + k} kind={k} table={{ id: t.id, name: t.name, url: "" }} site={site} src={sheet.srcs[`${t.id}:${k}`] ?? null} />)}
          </div>))}
      </div>}
    </>
  );
}
