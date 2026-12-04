"use client";
import { useEffect, useState } from "react";
import { Upload, Send } from "lucide-react";
import { get, put, post, upload, rs, MASTER_TTL } from "@/lib/api";
import { friendlyError } from "@/lib/errors";
import { useLoad } from "@/lib/useLoad";
import { toast } from "@/store/toast";
import { useAuth } from "@/store/auth";
import { Badge, Button, Card, ErrorBox, Field, Input, PageHeader, Select, Spinner } from "@/components/ui";

const URLS: [string, string][] = [["googleReviewUrl", "Google review link"], ["tiktokUrl", "TikTok"], ["instagramUrl", "Instagram"], ["facebookUrl", "Facebook"], ["websiteUrl", "Website"], ["allergensUrl", "Allergens page"], ["privacyUrl", "Privacy policy page"]];

const CTL: [string, string, string][] = [["significantLossValue", "Loss that needs a second look (₦)", "A single wastage entry worth this much or more is flagged for the owner."], ["evidenceAboveValue", "Photo required above (₦)", "Wastage worth more than this must come with a photo."], ["discountLimitPct", "Manager discount limit (%)", "Bigger discounts and free meals need the owner."], ["materialVariancePct", "Stocktake: needs owner when off by (%)", "Count differences at or above this need the owner's approval."], ["materialVarianceValue", "Stocktake: needs owner when worth (₦)", "Or when the value of the difference reaches this."]];
function Restaurant() {
  const { me } = useAuth(); const canCtl = !!me?.policy.canManageSettings || me?.role === "ADMIN"; const outlets = useLoad(() => (canCtl ? get<{ id: string; name: string }[]>(rs("/outlets")) : Promise.resolve([])), []);
  const { data, error, reload } = useLoad(() => get<any>(rs("/settings"), undefined, { ttl: MASTER_TTL }), [], "settings"); const [f, setF] = useState<any>(null); const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setF(data); }, [data]);
  const save = async () => { setBusy(true); try { const b: any = { name: f.name, tagline: f.tagline ?? "", logo: f.logo ?? "", background: f.background ?? "", currencySymbol: f.currencySymbol, soundEnabled: !!f.soundEnabled }; for (const [k] of URLS) b[k] = f[k] ?? ""; if (canCtl) for (const [k] of CTL) { const v = f[k]; if (v !== undefined && v !== null && v !== "") b[k] = k === "consumeAt" || k === "warehouseOutletId" ? v : Number(v); } await put(rs("/settings"), b); toast.ok("Saved"); reload(); } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); } };
  const pic = async (key: "logo" | "background", file?: File) => { if (!file) return; const fd = new FormData(); fd.append("file", file); try { const r = await upload<{ url: string }>(rs("/images"), fd); setF((x: any) => ({ ...x, [key]: r.url })); } catch (e) { toast.err(friendlyError(e)); } };
  if (error) return <ErrorBox text={error} retry={reload} />; if (!f) return <Spinner />;
  return (
    <Card className="mb-6 space-y-5 p-6"><h2 className="text-lg font-bold">Restaurant</h2>
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Name"><Input value={f.name ?? ""} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field><Field label="Tagline"><Input value={f.tagline ?? ""} onChange={(e) => setF({ ...f, tagline: e.target.value })} /></Field></div>
      <div className="grid gap-4 sm:grid-cols-2">
        {(["logo", "background"] as const).map((k) => <div key={k}><p className="label mb-1">{k === "logo" ? "Logo" : "Menu background photo"}</p><div className="flex items-center gap-3">{f[k] /* eslint-disable-next-line @next/next/no-img-element */ ? <img src={f[k]} alt="" className="h-14 w-14 rounded-lg object-cover" /> : <div className="h-14 w-14 rounded-lg bg-gray-100" />}<label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-sm font-semibold hover:bg-gray-50"><Upload className="h-4 w-4" />Upload<input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => pic(k, e.target.files?.[0])} /></label>{f[k] && <button className="text-xs text-error underline" onClick={() => setF({ ...f, [k]: "" })}>Remove</button>}</div>{k === "logo" && <p className="mt-1 text-xs text-outline">Empty = the NigitTriple logo is used.</p>}</div>)}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">{URLS.map(([k, l]) => <Field key={k} label={l}><Input type="url" placeholder="https://" value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>)}<Field label="Currency symbol"><Input maxLength={5} value={f.currencySymbol ?? "₦"} onChange={(e) => setF({ ...f, currencySymbol: e.target.value })} /></Field></div>
      <label className="flex items-start gap-3 rounded-xl bg-surface-low p-4 text-sm"><input type="checkbox" className="mt-0.5" checked={!!f.soundEnabled} onChange={(e) => setF({ ...f, soundEnabled: e.target.checked })} /><span><b>Kitchen sound</b><br /><span className="text-ink-variant">Play a chime on the kitchen screen when a new order arrives.</span></span></label>
      {canCtl && <div className="space-y-4 border-t border-gray-100 pt-5"><h3 className="font-bold">Stock controls</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Take ingredients off stock when" hint="Done once per order, using the recipe in force at that moment"><Select value={f.consumeAt ?? "ATTENDING"} onChange={(e) => setF({ ...f, consumeAt: e.target.value })}><option value="ATTENDING">The kitchen starts preparing</option><option value="READY">The order is ready</option></Select></Field>
          <Field label="Linked warehouse outlet" hint="Only used to match transfers to this kitchen. Stock is never synced."><Select value={f.warehouseOutletId ?? ""} onChange={(e) => setF({ ...f, warehouseOutletId: e.target.value })}><option value="">Not linked</option>{(outlets.data ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</Select></Field>
          {CTL.map(([k, l, h]) => <Field key={k} label={l} hint={h}><Input type="number" min={0} value={f[k] ?? ""} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></Field>)}
        </div></div>}
      <div className="flex justify-end"><Button loading={busy} onClick={save}>Save changes</Button></div>
    </Card>
  );
}

function Email() {
  const { data, error, reload } = useLoad(() => get<any>("/email-settings", undefined, { ttl: MASTER_TTL }), [], "email-settings"); const [f, setF] = useState<any>({}); const [key, setKey] = useState(""); const [to, setTo] = useState(""); const [busy, setBusy] = useState(""); 
  useEffect(() => { if (data) setF(data); }, [data]);
  const save = async (extra: any = {}) => { setBusy("save"); try { await put("/email-settings", { provider: f.chosen ?? f.provider, fromName: f.fromName, fromEmail: f.fromEmail, ...(key ? { resendApiKey: key } : {}), ...extra }); setKey(""); toast.ok("Email settings saved"); reload(); } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(""); } };
  const test = async () => { setBusy("test"); try { const r = await post<any>("/email-settings/test", { to }); toast.ok(`Test email sent to ${r.to} using ${r.provider === "RESEND" ? "Resend" : "SMTP"}`); } catch (e) { toast.err(friendlyError(e)); } finally { setBusy(""); } };
  if (error) return <ErrorBox text={error} retry={reload} />; if (!data) return <Spinner />;
  return (
    <Card className="space-y-4 p-6"><div className="flex items-center justify-between"><h2 className="text-lg font-bold">Email (shared by the store, warehouse and restaurant)</h2><Badge tone={data.hasKey ? "green" : "amber"}>{data.provider === "RESEND" ? "Resend" : "SMTP"}{data.hasKey || data.provider === "SMTP" ? "" : " · key needed"}</Badge></div>
      <p className="text-sm text-ink-variant">One setting for all three apps. Resend is the default. Create a key at resend.com, verify your sending domain, then paste the key here.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Provider"><Select value={f.chosen ?? "RESEND"} onChange={(e) => setF({ ...f, chosen: e.target.value })}><option value="RESEND">Resend (recommended)</option><option value="SMTP">SMTP (server settings)</option></Select></Field>
        <Field label="Resend API key" hint={data.keyHint ? `Saved: ${data.keyHint} (${data.keyFrom}). Leave empty to keep it.` : "Starts with re_"}><Input type="password" autoComplete="off" value={key} onChange={(e) => setKey(e.target.value)} placeholder={data.keyHint ?? "re_…"} /></Field>
        <Field label="From name"><Input value={f.fromName ?? ""} onChange={(e) => setF({ ...f, fromName: e.target.value })} /></Field>
        <Field label="From email" hint="Must be on a domain verified in Resend"><Input type="email" value={f.fromEmail ?? ""} onChange={(e) => setF({ ...f, fromEmail: e.target.value })} placeholder="hello@yourdomain.com" /></Field>
      </div>
      <div className="flex flex-wrap items-end justify-between gap-3"><div className="flex items-end gap-2"><Field label="Send a test to"><Input type="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder="you@company.com" /></Field><Button variant="ghost" loading={busy === "test"} disabled={!to} onClick={test}><Send className="h-4 w-4" />Send test</Button></div>
        <div className="flex gap-2">{data.keyFrom === "settings" && <Button variant="ghost" onClick={() => save({ clearKey: true })}>Remove saved key</Button>}<Button loading={busy === "save"} onClick={() => save()}>Save email settings</Button></div></div>
    </Card>
  );
}
export default function Settings() { return (<><PageHeader title="Settings" /><Restaurant /><Email /></>); }
