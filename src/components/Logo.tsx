"use client";
import { UtensilsCrossed } from "lucide-react";
import type { Site } from "@/lib/types";

/** The restaurant's logo (or the NigitTriple one when it has none) with the name. `light` = for dark backgrounds. */
export function LogoMark({ site, sub, light, size = 36 }: { site: Site; sub?: string; light?: boolean; size?: number }) {
  return (
    <div className="flex items-center gap-2.5">
      {site.logo
        // eslint-disable-next-line @next/next/no-img-element
        ? <img src={site.logo} alt={site.name} style={{ height: size, width: size }} className="rounded-lg object-contain" />
        : <div style={{ height: size, width: size }} className="flex items-center justify-center rounded-lg bg-brand-600 text-white"><UtensilsCrossed className="h-1/2 w-1/2" /></div>}
      <div className="leading-tight"><p className={`text-sm font-bold ${light ? "text-white" : "text-gray-900"}`}>{site.name}</p>{sub && <p className={`text-[11px] ${light ? "text-white/60" : "text-gray-500"}`}>{sub}</p>}</div>
    </div>
  );
}
export function LogoText({ site }: { site: Site }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (site.logo) return <img src={site.logo} alt={site.name} className="mx-auto h-14 object-contain" />;
  return <span className="text-3xl font-bold tracking-tight text-brand-700">{site.name}</span>;
}
