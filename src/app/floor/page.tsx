"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { get, rs } from "@/lib/api";
import { usePoll } from "@/lib/usePoll";
import { friendlyError } from "@/lib/errors";
import type { BoardRow } from "@/lib/types";
import { Guard } from "@/components/Guard";
import { TableGrid } from "@/components/TableGrid";
import { ErrorBox, Spinner } from "@/components/ui";

function Floor() {
  const router = useRouter(); const [rows, setRows] = useState<BoardRow[] | null>(null); const [err, setErr] = useState("");
  const load = async () => { try { const d = await get<{ tables: BoardRow[] }>(rs("/board")); setRows(d.tables); setErr(""); } catch (e) { setErr(friendlyError(e)); } };
  usePoll(load, 8000);
  return (
    <main className="mx-auto max-w-7xl p-4 sm:p-6">
      <div className="mb-4 flex items-center justify-between"><h1 className="text-2xl font-bold">Tables</h1>
        <button onClick={load} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-semibold text-gray-600 hover:bg-gray-100"><RefreshCw className="h-4 w-4" />Refresh</button></div>
      {err && <ErrorBox text={err} retry={load} />}
      {!rows && !err ? <Spinner /> : rows && <TableGrid rows={rows} mode="floor" onPick={(r) => router.push(`/floor/table/?id=${r.id}`)} />}
    </main>
  );
}
export default function Page() { return <Guard need="canFloor"><Floor /></Guard>; }
