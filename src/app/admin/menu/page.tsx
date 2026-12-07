"use client";
import { useMemo, useState } from "react";
import { Plus, Pencil, Trash2, Search, Upload, Link2 } from "lucide-react";
import { get, post, put, del, upload, rs, MASTER_TTL } from "@/lib/api";
import { friendlyError } from "@/lib/errors";
import { useLoad } from "@/lib/useLoad";
import { byOrder, price } from "@/lib/menu";
import { STATION_LABEL } from "@/lib/stations";
import type { Cat, Item } from "@/lib/types";
import { toast } from "@/store/toast";
import { Badge, Button, Card, ErrorBox, Field, Input, Modal, PageHeader, Select, Spinner, Textarea, cx } from "@/components/ui";

interface Sug { id: string; name: string; sku?: string; barcode?: string; image: string | null; onMenu: boolean; prefill: any }
export default function MenuAdmin() {
  const cats = useLoad(() => get<Cat[]>(rs("/categories"), undefined, { ttl: MASTER_TTL }), [], "cats"); const items = useLoad(() => get<Item[]>(rs("/items"), undefined, { ttl: MASTER_TTL }), [], "items");
  const [sel, setSel] = useState<string | null>(null); const [cat, setCat] = useState<Partial<Cat> | null>(null); const [it, setIt] = useState<Partial<Item> | null>(null); const [busy, setBusy] = useState(false);
  const tops = useMemo(() => byOrder((cats.data ?? []).filter((c) => !c.parentId) as any) as Cat[], [cats.data]);
  const kids = (id: string) => byOrder((cats.data ?? []).filter((c) => c.parentId === id) as any) as Cat[];
  const shown = useMemo(() => { const all = items.data ?? []; if (!sel) return all; const ids = new Set([sel, ...(cats.data ?? []).filter((c) => c.parentId === sel).map((c) => c.id)]); return all.filter((i) => ids.has(i.categoryId)); }, [items.data, cats.data, sel]);
  const nameOf = (id: string) => cats.data?.find((c) => c.id === id)?.name ?? "—";
  const catStation = (id?: string) => cats.data?.find((c) => c.id === id)?.effectiveStation;
  const reloadAll = () => { cats.reload(); items.reload(); };

  const saveCat = async () => { if (!cat) return; setBusy(true); try { const b = { name: cat.name, nameIt: cat.nameIt ?? "", parentId: cat.parentId ?? "", sortOrder: cat.sortOrder ?? 0, isActive: cat.isActive ?? true, station: cat.station ?? "" }; cat.id ? await put(rs(`/categories/${cat.id}`), b) : await post(rs("/categories"), b); setCat(null); toast.ok("Saved"); reloadAll(); } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); } };
  const delCat = async (c: Cat) => { if (!confirm(`Delete "${c.name}"?`)) return; try { await del(rs(`/categories/${c.id}`)); if (sel === c.id) setSel(null); reloadAll(); } catch (e) { toast.err(friendlyError(e)); } };
  const saveItem = async () => {
    if (!it) return; setBusy(true);
    try { const b = { name: it.name, nameIt: it.nameIt ?? "", description: it.description ?? "", descriptionIt: it.descriptionIt ?? "", price: it.price, categoryId: it.categoryId, image: it.image ?? "", allergens: it.allergens ?? [], isAvailable: it.isAvailable ?? true, warehouseProductId: it.warehouseProductId ?? "", station: it.station ?? "" }; it.id ? await put(rs(`/items/${it.id}`), b) : await post(rs("/items"), b); setIt(null); toast.ok("Saved"); items.reload(); }
    catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); }
  };
  const delItem = async (i: Item) => { if (!confirm(`Delete "${i.name}"? Past orders keep their own copy.`)) return; try { await del(rs(`/items/${i.id}`)); items.reload(); } catch (e) { toast.err(friendlyError(e)); } };
  const toggle = async (i: Item) => { try { await put(rs(`/items/${i.id}`), { isAvailable: !i.isAvailable }); items.reload(); } catch (e) { toast.err(friendlyError(e)); } };

  // warehouse suggestions: search, pick one → fills the form and links it
  const [sq, setSq] = useState(""); const [sug, setSug] = useState<Sug[] | null>(null); const [sBusy, setSBusy] = useState(false);
  const search = async () => { setSBusy(true); try { setSug(await get<Sug[]>(rs("/suggestions"), { q: sq, limit: 8 })); } catch (e) { toast.err(friendlyError(e)); } finally { setSBusy(false); } };
  const use = (s: Sug) => { const p = s.prefill ?? {}; setIt((x) => ({ ...x, name: x?.name || p.name, description: x?.description || p.description || p.shortDescription || "", image: x?.image || (p.images?.[0] ?? null), allergens: x?.allergens?.length ? x.allergens : (p.allergens ?? []), warehouseProductId: s.id })); setSug(null); setSq(""); };
  const pickFile = async (f: File | undefined) => { if (!f) return; const fd = new FormData(); fd.append("file", f); try { const r = await upload<{ url: string }>(rs("/images"), fd); setIt((x) => ({ ...x, image: r.url })); } catch (e) { toast.err(friendlyError(e)); } };

  return (
    <>
      <PageHeader title="Menu" sub="What guests see and what waiters can order" actions={<><Button variant="ghost" onClick={() => setCat({ isActive: true, sortOrder: (cats.data?.length ?? 0) + 1, parentId: sel && !cats.data?.find((c) => c.id === sel)?.parentId ? sel : null })}><Plus className="h-4 w-4" />Category</Button><Button disabled={!cats.data?.length} onClick={() => setIt({ isAvailable: true, categoryId: sel ?? (cats.data?.find((c) => c.parentId)?.id ?? cats.data?.[0]?.id) })}><Plus className="h-4 w-4" />Menu item</Button></>} />
      {(cats.error || items.error) && <ErrorBox text={(cats.error || items.error)!} retry={reloadAll} />}
      <div className="grid gap-4 lg:grid-cols-[260px_1fr]">
        <Card className="p-3"><button onClick={() => setSel(null)} className={cx("mb-1 w-full rounded-lg px-3 py-2 text-left text-sm font-semibold", !sel ? "bg-brand-50 text-brand-700" : "hover:bg-gray-50")}>All items ({items.data?.length ?? 0})</button>
          {cats.loading && !cats.data ? <Spinner /> : tops.map((t) => (
            <div key={t.id} className="mb-1">
              <div className={cx("group flex items-center justify-between rounded-lg px-3 py-2 text-sm font-bold uppercase", sel === t.id ? "bg-brand-50 text-brand-700" : "hover:bg-gray-50")}><button className="flex-1 text-left" onClick={() => setSel(t.id)}>{t.name}{t.isActive === false && " (hidden)"}</button><Mini onEdit={() => setCat(t)} onDelete={() => delCat(t)} /></div>
              {kids(t.id).map((k) => <div key={k.id} className={cx("group ml-3 flex items-center justify-between rounded-lg px-3 py-1.5 text-sm", sel === k.id ? "bg-brand-50 font-semibold text-brand-700" : "hover:bg-gray-50")}><button className="flex-1 text-left" onClick={() => setSel(k.id)}>{k.name}{k.isActive === false && " (hidden)"}</button><Mini onEdit={() => setCat(k)} onDelete={() => delCat(k)} /></div>)}
            </div>))}
          {!cats.data?.length && !cats.loading && <p className="p-3 text-sm text-ink-variant">Start with a category like Drinks, Food or Wines, then add groups (Pizza, Pasta…) inside it.</p>}
        </Card>
        <Card className="divide-y divide-gray-100">
          {items.loading && !items.data ? <Spinner /> : !shown.length ? <p className="p-8 text-center text-sm text-ink-variant">No items here yet.</p> : shown.map((i) => (
            <div key={i.id} className="flex items-center gap-3 p-3">
              {i.image /* eslint-disable-next-line @next/next/no-img-element */ ? <img src={i.image} alt="" className="h-12 w-12 rounded-lg object-cover" /> : <div className="h-12 w-12 rounded-lg bg-gray-100" />}
              <div className="min-w-0 flex-1"><p className="truncate font-semibold">{i.name}{i.warehouseProductId && <Link2 className="ml-1.5 inline h-3.5 w-3.5 text-brand-600" aria-label="Linked to a warehouse product" />}</p><p className="truncate text-xs text-ink-variant">{nameOf(i.categoryId)} · {i.description}</p></div>
              {i.effectiveStation && <Badge tone={i.effectiveStation === "BAR" ? "blue" : "gray"}>{STATION_LABEL[i.effectiveStation]}</Badge>}
              <span className="num text-sm font-semibold">{price(i.price)}</span>
              <button onClick={() => toggle(i)} title="Show or hide on the menu"><Badge tone={i.isAvailable ? "green" : "gray"}>{i.isAvailable ? "Available" : "Hidden"}</Badge></button>
              <button aria-label="Edit" onClick={() => setIt(i)} className="rounded p-1.5 hover:bg-gray-100"><Pencil className="h-4 w-4" /></button><button aria-label="Delete" onClick={() => delItem(i)} className="rounded p-1.5 text-error hover:bg-error-soft"><Trash2 className="h-4 w-4" /></button>
            </div>))}
        </Card>
      </div>

      <Modal open={!!cat} onClose={() => setCat(null)} title={cat?.id ? "Edit category" : "Add category"} footer={<><Button variant="ghost" onClick={() => setCat(null)}>Cancel</Button><Button loading={busy} onClick={saveCat}>Save</Button></>}>
        {cat && <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3"><Field label="Name (English)"><Input value={cat.name ?? ""} onChange={(e) => setCat({ ...cat, name: e.target.value })} autoFocus /></Field><Field label="Nome (Italiano)"><Input value={cat.nameIt ?? ""} onChange={(e) => setCat({ ...cat, nameIt: e.target.value })} /></Field></div>
          <Field label="Inside" hint="Leave empty for a top section (Drinks, Food, Wines)"><Select value={cat.parentId ?? ""} onChange={(e) => setCat({ ...cat, parentId: e.target.value || null })}><option value="">— Top section —</option>{tops.filter((t) => t.id !== cat.id).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}</Select></Field>
          <Field label="Prepared at" hint="Orders for this category print at the kitchen or at the bar. Automatic uses the section (Drinks, Wines… go to the bar, the rest to the kitchen)."><Select value={cat.station ?? ""} onChange={(e) => setCat({ ...cat, station: (e.target.value || null) as Cat["station"] })}><option value="">{`Automatic${cat.effectiveStation ? ` (${STATION_LABEL[cat.effectiveStation]})` : ""}`}</option><option value="KITCHEN">Kitchen</option><option value="BAR">Bar</option></Select></Field>
          <Field label="Position"><Input type="number" value={cat.sortOrder ?? 0} onChange={(e) => setCat({ ...cat, sortOrder: Number(e.target.value) })} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={cat.isActive ?? true} onChange={(e) => setCat({ ...cat, isActive: e.target.checked })} />Show on the menu</label>
        </div>}
      </Modal>

      <Modal wide open={!!it} onClose={() => { setIt(null); setSug(null); }} title={it?.id ? "Edit menu item" : "Add menu item"} footer={<><Button variant="ghost" onClick={() => setIt(null)}>Cancel</Button><Button loading={busy} onClick={saveItem}>Save</Button></>}>
        {it && <div className="space-y-4">
          {!it.id && <div className="rounded-xl border border-brand-200 bg-brand-50 p-3"><p className="mb-2 text-sm font-semibold text-brand-800">Start from a warehouse product (optional)</p>
            <div className="flex gap-2"><Input value={sq} onChange={(e) => setSq(e.target.value)} onKeyDown={(e) => e.key === "Enter" && search()} placeholder="Search by name, SKU or barcode" /><Button variant="ghost" loading={sBusy} onClick={search}><Search className="h-4 w-4" />Search</Button></div>
            {sug && (sug.length ? <ul className="mt-2 divide-y divide-brand-100 rounded-lg bg-white text-sm">{sug.map((s) => <li key={s.id}><button onClick={() => use(s)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-brand-50">{s.image /* eslint-disable-next-line @next/next/no-img-element */ ? <img src={s.image} alt="" className="h-8 w-8 rounded object-cover" /> : <span className="h-8 w-8 rounded bg-gray-100" />}<span className="flex-1">{s.name}<span className="ml-2 text-xs text-outline">{s.sku ?? s.barcode}</span></span>{s.onMenu && <Badge tone="amber">Already on menu</Badge>}</button></li>)}</ul> : <p className="mt-2 text-sm text-ink-variant">Nothing found in the warehouse.</p>)}
            <p className="mt-2 text-xs text-ink-variant">This only copies the name, photo and description and keeps a link. You set the menu price yourself.</p></div>}
          {it.warehouseProductId && <p className="flex items-center gap-1.5 text-xs font-semibold text-brand-700"><Link2 className="h-3.5 w-3.5" />Linked to a warehouse product <button className="font-normal text-error underline" onClick={() => setIt({ ...it, warehouseProductId: null })}>unlink</button></p>}
          <div className="grid gap-3 sm:grid-cols-2"><Field label="Name (English)"><Input value={it.name ?? ""} onChange={(e) => setIt({ ...it, name: e.target.value })} /></Field><Field label="Nome (Italiano)"><Input value={it.nameIt ?? ""} onChange={(e) => setIt({ ...it, nameIt: e.target.value })} /></Field></div>
          <div className="grid gap-3 sm:grid-cols-2"><Field label="Description"><Textarea rows={3} value={it.description ?? ""} onChange={(e) => setIt({ ...it, description: e.target.value })} /></Field><Field label="Descrizione"><Textarea rows={3} value={it.descriptionIt ?? ""} onChange={(e) => setIt({ ...it, descriptionIt: e.target.value })} /></Field></div>
          <div className="grid gap-3 sm:grid-cols-3"><Field label="Price"><Input type="number" min={0} step="0.01" value={it.price ?? ""} onChange={(e) => setIt({ ...it, price: e.target.value === "" ? undefined : Number(e.target.value) })} /></Field>
            <Field label="Category"><Select value={it.categoryId ?? ""} onChange={(e) => setIt({ ...it, categoryId: e.target.value })}>{tops.map((t) => <optgroup key={t.id} label={t.name}><option value={t.id}>{t.name} (general)</option>{kids(t.id).map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</optgroup>)}</Select></Field>
            <Field label="Allergens" hint="Comma separated"><Input value={(it.allergens ?? []).join(", ")} onChange={(e) => setIt({ ...it, allergens: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) })} /></Field></div>
          <div className="flex items-center gap-3">{it.image /* eslint-disable-next-line @next/next/no-img-element */ ? <img src={it.image} alt="" className="h-16 w-16 rounded-lg object-cover" /> : <div className="h-16 w-16 rounded-lg bg-gray-100" />}
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-sm font-semibold hover:bg-gray-50"><Upload className="h-4 w-4" />Upload photo<input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => pickFile(e.target.files?.[0])} /></label>
            {it.image && <button className="text-xs text-error underline" onClick={() => setIt({ ...it, image: null })}>Remove</button>}</div>
          <Field label="Prepared at" hint="Only change this for an item that goes somewhere other than its category (for example an affogato on the Drinks list that the kitchen makes)."><Select value={it.station ?? ""} onChange={(e) => setIt({ ...it, station: (e.target.value || null) as Item["station"] })}><option value="">{`Same as its category${catStation(it.categoryId) ? ` (${STATION_LABEL[catStation(it.categoryId)!]})` : ""}`}</option><option value="KITCHEN">Kitchen</option><option value="BAR">Bar</option></Select></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={it.isAvailable ?? true} onChange={(e) => setIt({ ...it, isAvailable: e.target.checked })} />Available (shown on the menu and can be ordered)</label>
        </div>}
      </Modal>
    </>
  );
}
const Mini = ({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) => <span className="flex opacity-0 transition group-hover:opacity-100 focus-within:opacity-100"><button aria-label="Edit category" onClick={onEdit} className="rounded p-1 hover:bg-gray-200"><Pencil className="h-3.5 w-3.5" /></button><button aria-label="Delete category" onClick={onDelete} className="rounded p-1 text-error hover:bg-error-soft"><Trash2 className="h-3.5 w-3.5" /></button></span>;
