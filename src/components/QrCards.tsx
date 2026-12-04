"use client";
import { useEffect, useState } from "react";
import { UtensilsCrossed } from "lucide-react";
import { qrPng } from "@/lib/qr";
import type { Site } from "@/lib/types";

/** The QR image for a link (made in the browser, nothing is sent anywhere). */
export function useQr(text: string | null, width = 600) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => { let off = false; setSrc(null); if (text) qrPng(text, width).then((s) => { if (!off) setSrc(s); }).catch(() => {}); return () => { off = true; }; }, [text, width]);
  return src;
}

export type QrKind = "customer" | "staff";
export interface QrTable { id: string; name: string; url: string }

/** One printable card: the table name, the code and what to do with it. Staff cards are marked so they never get put on a table by mistake. */
export function QrCard({ kind, table, site, src }: { kind: QrKind; table: QrTable; site: Pick<Site, "name" | "logo">; src: string | null }) {
  const staff = kind === "staff";
  return (
    <div className={`break-inside-avoid rounded-2xl border-2 bg-white p-5 text-center ${staff ? "border-dashed border-gray-800" : "border-gray-300"}`} style={{ breakInside: "avoid" }}>
      {staff && <p className="mb-2 rounded-md bg-gray-900 py-1 text-[11px] font-bold uppercase tracking-[0.25em] text-white">Staff only · do not give to guests</p>}
      <div className="mb-2 flex items-center justify-center gap-2">
        {site.logo
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={site.logo} alt="" className="h-8 w-8 object-contain" />
          : <UtensilsCrossed className="h-6 w-6 text-gray-700" />}
        <span className="text-sm font-bold tracking-wide">{site.name}</span>
      </div>
      <p className="text-3xl font-extrabold">{table.name}</p>
      <div className="mx-auto my-3 h-44 w-44">
        {src
          // eslint-disable-next-line @next/next/no-img-element
          ? <img src={src} alt={`${staff ? "Staff" : "Customer"} QR code for ${table.name}`} className="h-full w-full" />
          : <div className="h-full w-full animate-pulse rounded bg-gray-100" />}
      </div>
      {staff
        ? <><p className="text-base font-bold">See this table&apos;s orders</p><p className="mt-1 text-xs text-gray-600">Scan with your phone and sign in to see every order on this table, its status and who created it.</p></>
        : <><p className="text-base font-bold">Scan to order</p><p className="mt-1 text-xs text-gray-600">Open the menu on your phone, choose your dishes and send your order to the kitchen. Your waiter will confirm it.</p></>}
    </div>
  );
}

/** A card that makes its own QR (used in the print sheet and the preview). */
export function QrCardAuto(p: { kind: QrKind; table: QrTable; site: Pick<Site, "name" | "logo"> }) {
  const src = useQr(p.table.url);
  return <QrCard {...p} src={src} />;
}
