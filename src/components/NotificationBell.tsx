"use client";
import Link from "next/link";
import { useState } from "react";
import { Bell, Check } from "lucide-react";
import { get, post, rs } from "@/lib/api";
import { friendlyError } from "@/lib/errors";
import { usePoll } from "@/lib/usePoll";
import { fmtDateTime } from "@/lib/time";
import { toast } from "@/store/toast";

interface Note { id: string; kind: string; title: string; detail?: string; href: string; at?: string | null; quick?: "adjustment" | "refund"; level: "action" | "info" | "alert" }
const DOT: Record<string, string> = { action: "bg-brand-600", alert: "bg-amber-500", info: "bg-gray-400" };

/** The bell in the top bar: what needs you now. The owner can approve a correction or refund right here. */
export function NotificationBell() {
  const [data, setData] = useState<{ count: number; total: number; items: Note[] } | null>(null); const [open, setOpen] = useState(false); const [busy, setBusy] = useState<string | null>(null);
  const load = async () => { try { setData(await get(rs("/notifications"))); } catch { /* the bell stays quiet if the server is unreachable */ } };
  usePoll(load, 60_000);
  const approve = async (n: Note) => {
    setBusy(n.id);
    try { await post(rs(n.quick === "adjustment" ? `/stock/adjustment-requests/${n.id}/approve` : `/refunds/${n.id}/approve`), n.quick === "adjustment" ? { note: "" } : {}); toast.ok(n.quick === "adjustment" ? "Approved and applied" : "Refund approved"); await load(); }
    catch (e) { toast.err(friendlyError(e)); } finally { setBusy(null); }
  };
  const count = data?.count ?? 0;
  return (
    <div className="relative">
      <button onClick={() => { setOpen(!open); if (!open) load(); }} className="relative rounded-full p-2 text-gray-600 hover:bg-gray-100" aria-label={count ? `${count} things need you` : "Notifications"} aria-haspopup="dialog" aria-expanded={open}>
        <Bell className="h-5 w-5" />
        {count > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-error px-1 text-[10px] font-bold text-white">{count > 99 ? "99+" : count}</span>}
      </button>
      {open && (<>
        <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
        <div role="dialog" aria-label="Notifications" className="fixed inset-x-3 top-16 z-20 max-h-[75vh] overflow-y-auto rounded-2xl border border-gray-100 bg-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[380px]">
          <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3"><p className="font-bold">Needs you</p><p className="text-xs text-outline">{count ? `${count} to do` : "All clear"}</p></div>
          {!data?.items.length ? <p className="px-4 py-10 text-center text-sm text-ink-variant">Nothing is waiting for you.</p> : (
            <ul className="divide-y divide-gray-100">
              {data.items.map((n) => (
                <li key={`${n.kind}-${n.id}`} className="px-4 py-3">
                  <div className="flex gap-3">
                    <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${DOT[n.level]}`} aria-hidden />
                    <div className="min-w-0 flex-1">
                      <Link href={n.href} onClick={() => setOpen(false)} className="block text-sm font-semibold hover:underline">{n.title}</Link>
                      {n.detail && <p className="mt-0.5 text-xs text-ink-variant">{n.detail}</p>}
                      {n.at && <p className="mt-0.5 text-[11px] text-outline">{fmtDateTime(n.at)}</p>}
                      {n.quick && <div className="mt-2 flex gap-2">
                        <button disabled={busy === n.id} onClick={() => approve(n)} className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-60"><Check className="h-3.5 w-3.5" />{busy === n.id ? "Working…" : "Approve"}</button>
                        <Link href={n.href} onClick={() => setOpen(false)} className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-semibold text-gray-700">Review or reject</Link>
                      </div>}
                    </div>
                  </div>
                </li>))}
            </ul>)}
        </div>
      </>)}
    </div>
  );
}
