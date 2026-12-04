"use client";
import type { BoardRow } from "@/lib/types";
import { minutesSince } from "@/lib/menu";
import { Empty } from "./ui";

/** The floor: one tile per table. `kitchen` shows the number of open orders as the badge; `floor` also shows how many are ready to serve. */
export function TableGrid({ rows, mode, onPick }: { rows: BoardRow[]; mode: "floor" | "kitchen"; onPick: (r: BoardRow) => void }) {
  if (!rows.length) return <Empty text="No tables yet. An admin can add them in the dashboard." />;
  const zones = [...new Set(rows.map((r) => r.zone ?? ""))];
  return (
    <div className="space-y-6">
      {zones.map((z) => (
        <section key={z || "all"}>
          {zones.length > 1 && <h2 className="label mb-2">{z || "Tables"}</h2>}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
            {rows.filter((r) => (r.zone ?? "") === z).map((r) => {
              const open = r.active > 0, wait = minutesSince(r.oldestAt);
              const tone = r.ready > 0 && mode === "floor" ? "border-brand-500 bg-brand-50" : r.notAttended > 0 ? "border-gold-500 bg-amber-soft" : open ? "border-brand-200 bg-white" : "border-gray-200 bg-white";
              return (
                <button key={r.id} onClick={() => onPick(r)} className={`relative flex aspect-[4/3] flex-col items-center justify-center rounded-2xl border-2 p-3 text-center shadow-card transition hover:-translate-y-0.5 hover:shadow-md ${tone}`} aria-label={`${r.name}${open ? `, ${r.active} open orders` : ""}`}>
                  {open && <span className={`pop absolute -right-2 -top-2 flex h-8 min-w-8 items-center justify-center rounded-full px-2 text-sm font-bold text-white shadow ${mode === "floor" && r.ready > 0 ? "bg-brand-600" : r.notAttended > 0 ? "bg-error" : "bg-gold-500"}`}>{mode === "floor" && r.ready > 0 ? r.ready : r.active}</span>}
                  <span className="text-lg font-bold">{r.name}</span>
                  {r.seats ? <span className="text-xs text-ink-variant">{r.seats} seats</span> : null}
                  {open && <span className="mt-1 text-[11px] font-semibold text-ink-variant">{mode === "floor" && r.ready > 0 ? `${r.ready} ready to serve` : `waiting ${wait} min`}</span>}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
