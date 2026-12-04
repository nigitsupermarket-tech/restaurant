"use client";
import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** Page through a list that is already in memory. `resetKey` sends you back to page 1 when a filter changes. */
export function usePaged<T>(rows: T[], size = 25, resetKey: unknown = "") {
  const [page, setPage] = useState(1); const pages = Math.max(1, Math.ceil(rows.length / size));
  useEffect(() => { setPage(1); }, [resetKey]);
  const p = Math.min(page, pages);
  return { page: p, pages, size, total: rows.length, slice: rows.slice((p - 1) * size, p * size), setPage };
}

function windowOf(page: number, pages: number): (number | "…")[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i + 1);
  const s = new Set([1, pages, page - 1, page, page + 1]); const out: (number | "…")[] = []; let last = 0;
  for (const n of [...s].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b)) { if (n - last > 1) out.push("…"); out.push(n); last = n; }
  return out;
}

export function Pagination({ page, pages, total, size, onPage }: { page: number; pages: number; total: number; size: number; onPage: (n: number) => void }) {
  if (total <= size) return null;
  const from = (page - 1) * size + 1, to = Math.min(total, page * size);
  const btn = "flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm font-medium transition disabled:opacity-40";
  return (
    <nav className="no-print flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 px-4 py-3" aria-label="Pages">
      <p className="text-xs text-ink-variant">Showing <b>{from}–{to}</b> of <b>{total}</b></p>
      <div className="flex items-center gap-1">
        <button className={`${btn} hover:bg-gray-100`} disabled={page <= 1} onClick={() => onPage(page - 1)} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></button>
        {windowOf(page, pages).map((n, i) => n === "…" ? <span key={`d${i}`} className="px-1 text-outline">…</span> : <button key={n} onClick={() => onPage(n)} aria-current={n === page ? "page" : undefined} className={`${btn} ${n === page ? "bg-brand-600 text-white" : "hover:bg-gray-100"}`}>{n}</button>)}
        <button className={`${btn} hover:bg-gray-100`} disabled={page >= pages} onClick={() => onPage(page + 1)} aria-label="Next page"><ChevronRight className="h-4 w-4" /></button>
      </div>
    </nav>
  );
}

/** Render-prop wrapper: `<Paged rows={rows}>{(slice) => <Table>…</Table>}</Paged>` pages any list without a hook at the call site. */
export function Paged<T>({ rows, size = 25, resetKey = "", children }: { rows: T[]; size?: number; resetKey?: unknown; children: (slice: T[]) => import("react").ReactNode }) {
  const pg = usePaged(rows, size, resetKey);
  return <>{children(pg.slice)}<Pagination page={pg.page} pages={pg.pages} total={pg.total} size={pg.size} onPage={pg.setPage} /></>;
}
