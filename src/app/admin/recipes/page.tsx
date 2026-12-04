"use client";
import { useState } from "react";
import { Plus, X } from "lucide-react";
import { get, post, put, rs } from "@/lib/api";
import { friendlyError } from "@/lib/errors";
import { useLoad } from "@/lib/useLoad";
import { fmtDate } from "@/lib/time";
import { nairaText } from "@/lib/menu";
import { useAuth } from "@/store/auth";
import { toast } from "@/store/toast";
import { Badge, Button, Card, ErrorBox, Field, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import type { StockItem } from "@/lib/types";

const MODE: Record<string, string> = { RECIPE_TRACKED: "Recipe", DIRECT_STOCK_TRACKED: "Direct stock", NOT_INVENTORY_TRACKED: "Not tracked" };
const UNITS = ["g", "kg", "ml", "l", "pcs"];
type Ing = { stockItemId: string; qty: string; unit: string; wastagePct: string };
export default function Recipes() {
  const { me } = useAuth(); const p = me!.policy;
  const { data, loading, error, reload } = useLoad(() => get<any[]>(rs("/recipes")), []);
  const stock = useLoad(() => get<StockItem[]>(rs("/stock")), []);
  const [it, setIt] = useState<any>(null); const [mode, setMode] = useState("NOT_INVENTORY_TRACKED"); const [ings, setIngs] = useState<Ing[]>([]); const [direct, setDirect] = useState({ id: "", qty: "1" }); const [from, setFrom] = useState(""); const [versions, setVersions] = useState<any[]>([]); const [busy, setBusy] = useState(false);
  const open = async (i: any) => {
    setIt(i); setMode(i.trackingMode); setDirect({ id: i.directStockItemId ?? "", qty: String(i.directQtyPerSale ?? 1) }); setFrom(""); setVersions([]); setIngs([]);
    if (i.versions) { const v = await get<any[]>(rs(`/recipes/${i.id}/versions`)); setVersions(v); setIngs((v[0]?.lines ?? []).map((l: any) => ({ stockItemId: l.stockItemId, qty: String(l.qty), unit: l.unit, wastagePct: String(l.wastagePct ?? 0) }))); }
    else setIngs([{ stockItemId: "", qty: "", unit: "g", wastagePct: "0" }]);
  };
  const save = async () => {
    setBusy(true);
    try {
      if (mode === "RECIPE_TRACKED") await post(rs(`/recipes/${it.id}`), { lines: ings.map((x) => ({ stockItemId: x.stockItemId, qty: Number(x.qty), unit: x.unit, wastagePct: Number(x.wastagePct) || 0 })), ...(from && { effectiveFrom: new Date(from).toISOString() }) });
      await put(rs(`/items/${it.id}/tracking`), { trackingMode: mode, directStockItemId: mode === "DIRECT_STOCK_TRACKED" ? direct.id : undefined, directQtyPerSale: Number(direct.qty) || 1 });
      toast.ok(mode === "RECIPE_TRACKED" ? "Saved as a new recipe version" : "Saved"); setIt(null); reload();
    } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); }
  };
  const upd = (i: number, patch: Partial<Ing>) => setIngs(ings.map((x, n) => (n === i ? { ...x, ...patch } : x)));
  return (<>
    <PageHeader title="Recipes and stock tracking" sub="Choose how each dish uses stock. When an order reaches the set stage its ingredients come off once, using the recipe in force at that time." />
    {error && <ErrorBox text={error} retry={reload} />}
    <Card>{loading && !data ? <Spinner /> : (
      <Table head={["Dish", "Tracking", { t: "Price", right: true }, { t: "Cost / portion", right: true }, "Recipe", ""]} empty={!data?.length}>
        {data?.map((i) => <tr key={i.id}><Td className="font-semibold">{i.name}</Td><Td><Badge tone={i.trackingMode === "NOT_INVENTORY_TRACKED" ? "gray" : "green"}>{MODE[i.trackingMode]}</Badge></Td><Td right>{nairaText(i.price)}</Td><Td right>{i.portionCost != null ? <>{nairaText(i.portionCost)}<div className="text-xs text-outline">{Math.round((i.portionCost / i.price) * 100)}% of price</div></> : "—"}</Td><Td className="text-xs">{i.recipeVersion ? `v${i.recipeVersion} · ${i.ingredients} ingredients` : "—"}</Td><Td className="text-right">{p.canManageRecipes && <Button size="sm" variant="ghost" onClick={() => open(i)}>Set up</Button>}</Td></tr>)}
      </Table>)}</Card>
    <Modal wide open={!!it} onClose={() => setIt(null)} title={it ? `${it.name}` : ""} footer={<><Button variant="ghost" onClick={() => setIt(null)}>Cancel</Button><Button loading={busy} onClick={save}>Save</Button></>}>
      {it && <div className="space-y-4">
        <Field label="How does this dish use stock?"><Select value={mode} onChange={(e) => setMode(e.target.value)}><option value="RECIPE_TRACKED">By recipe: ingredients come off when it is made</option><option value="DIRECT_STOCK_TRACKED">Direct: one stock item per sale (e.g. a bottled drink)</option><option value="NOT_INVENTORY_TRACKED">Not tracked: no stock changes when it is sold</option></Select></Field>
        {mode === "DIRECT_STOCK_TRACKED" && <div className="grid gap-3 sm:grid-cols-2"><Field label="Stock item"><Select value={direct.id} onChange={(e) => setDirect({ ...direct, id: e.target.value })}><option value="">Choose…</option>{(stock.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name} ({s.unit})</option>)}</Select></Field><Field label="Taken per portion sold"><Input type="number" min={0} step="any" value={direct.qty} onChange={(e) => setDirect({ ...direct, qty: e.target.value })} /></Field></div>}
        {mode === "RECIPE_TRACKED" && <>
          <div className="space-y-2">{ings.map((x, n) => <div key={n} className="grid grid-cols-12 items-end gap-2"><div className="col-span-5"><Select value={x.stockItemId} onChange={(e) => upd(n, { stockItemId: e.target.value })} aria-label="Ingredient"><option value="">Ingredient…</option>{(stock.data ?? []).map((s) => <option key={s.id} value={s.id}>{s.name} ({s.unit})</option>)}</Select></div>
            <div className="col-span-2"><Input type="number" min={0} step="any" placeholder="Qty" value={x.qty} onChange={(e) => upd(n, { qty: e.target.value })} aria-label="Quantity" /></div><div className="col-span-2"><Select value={x.unit} onChange={(e) => upd(n, { unit: e.target.value })} aria-label="Unit">{UNITS.map((u) => <option key={u}>{u}</option>)}</Select></div>
            <div className="col-span-2"><Input type="number" min={0} max={100} placeholder="Waste %" value={x.wastagePct} onChange={(e) => upd(n, { wastagePct: e.target.value })} aria-label="Allowed waste percent" /></div><button className="col-span-1 rounded p-2 text-gray-500 hover:bg-gray-100" aria-label="Remove" onClick={() => setIngs(ings.filter((_, i) => i !== n))}><X className="h-4 w-4" /></button></div>)}
            <Button variant="ghost" size="sm" onClick={() => setIngs([...ings, { stockItemId: "", qty: "", unit: "g", wastagePct: "0" }])}><Plus className="h-4 w-4" />Add ingredient</Button></div>
          <p className="text-xs text-ink-variant">Amounts per one portion. Grams convert to kilograms and millilitres to litres automatically. Saving adds a new version; earlier orders keep the recipe they were made with.</p>
          <Field label="Starts from" hint="Leave empty for right now"><Input type="datetime-local" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
          {versions.length > 0 && <div><h3 className="mb-1 text-sm font-bold">History</h3><ul className="space-y-1 text-xs text-ink-variant">{versions.map((v) => <li key={v.id}>v{v.version} · from {fmtDate(v.effectiveFrom)} · {v.createdByName} · {v.lines.map((l: any) => `${l.stockItemName} ${l.qty}${l.unit}`).join(", ")}</li>)}</ul></div>}</>}
      </div>}
    </Modal>
  </>);
}
