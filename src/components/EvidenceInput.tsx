"use client";
import { useRef, useState } from "react";
import { Camera, X } from "lucide-react";
import { rs, upload } from "@/lib/api";
import { friendlyError } from "@/lib/errors";
import { toast } from "@/store/toast";

/** Photos as proof (damaged goods, big losses, wrong deliveries). Uploads go through the server; only https links are kept. */
export function EvidenceInput({ urls, onChange, max = 4 }: { urls: string[]; onChange: (u: string[]) => void; max?: number }) {
  const ref = useRef<HTMLInputElement>(null); const [busy, setBusy] = useState(false);
  const pick = async (files: FileList | null) => {
    if (!files?.length) return; setBusy(true);
    try { const next = [...urls]; for (const f of Array.from(files).slice(0, max - urls.length)) { const fd = new FormData(); fd.append("file", f); next.push((await upload<{ url: string }>(rs("/evidence"), fd)).url); } onChange(next); }
    catch (e) { toast.err(friendlyError(e)); } finally { setBusy(false); if (ref.current) ref.current.value = ""; }
  };
  return (
    <div className="flex flex-wrap items-center gap-2">
      {urls.map((u) => <span key={u} className="relative"><img src={u} alt="Evidence" className="h-14 w-14 rounded-lg object-cover" /><button type="button" aria-label="Remove photo" onClick={() => onChange(urls.filter((x) => x !== u))} className="absolute -right-1.5 -top-1.5 rounded-full bg-ink p-0.5 text-white"><X className="h-3 w-3" /></button></span>)}
      {urls.length < max && <button type="button" disabled={busy} onClick={() => ref.current?.click()} className="flex h-14 items-center gap-1.5 rounded-lg border border-dashed border-gray-300 px-3 text-sm text-gray-600 hover:bg-gray-50"><Camera className="h-4 w-4" />{busy ? "Uploading…" : "Add photo"}</button>}
      <input ref={ref} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" multiple hidden onChange={(e) => pick(e.target.files)} />
    </div>
  );
}
