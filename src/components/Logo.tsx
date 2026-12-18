"use client";
import type { Site } from "@/lib/types";
import { logoFor } from "@/lib/brand";

/** The restaurant's logo (the bundled Little Sicily logo unless one was uploaded in Settings) with the name. `light` = for dark backgrounds. */
export function LogoMark({ site, sub, light, size = 36 }: { site: Site; sub?: string; light?: boolean; size?: number }) {
  return (
    <div className="flex items-center gap-2.5">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={logoFor(site, !!light)} alt={site.name} style={{ height: size, width: "auto", maxWidth: size * 1.6 }} className="object-contain" />
      <div className="leading-tight"><p className={`text-sm font-bold ${light ? "text-white" : "text-gray-900"}`}>{site.name}</p>{sub && <p className={`text-[11px] ${light ? "text-white/60" : "text-gray-500"}`}>{sub}</p>}</div>
    </div>
  );
}
export function LogoText({ site }: { site: Site }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={logoFor(site, false)} alt={site.name} className="mx-auto h-28 object-contain" />;
}
