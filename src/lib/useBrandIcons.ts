"use client";
import { useEffect } from "react";
import axios from "axios";
import { API_URL } from "./api";

const KEY = "rs_brand", TTL = 10 * 60_000;
const ok = (v: unknown) => (typeof v === "string" && /^https?:\/\//i.test(v.trim()) ? v.trim() : null);
function setLink(rel: string, href: string) {
  // one link per kind, so the built-in .ico/.svg pair cannot override the brand icon
  const all = Array.from(document.querySelectorAll<HTMLLinkElement>(`link[rel='${rel}']`));
  const l = all[0] ?? Object.assign(document.createElement("link"), { rel });
  all.slice(1).forEach((x) => x.remove());
  if (!l.parentNode) document.head.appendChild(l);
  l.removeAttribute("type"); l.removeAttribute("sizes"); l.href = href;
}
/** Browser-tab icon: the favicon set in the store settings (same one the warehouse and the store use), else the restaurant's own logo, else the built-in icon in /public. */
export function useBrandIcons(ownLogo?: string | null) {
  useEffect(() => {
    const paint = (fav: string | null) => { const h = fav || ok(ownLogo); if (h) { setLink("icon", h); setLink("apple-touch-icon", h); } };
    let cached: { t: number; fav: string | null } | null = null;
    try { cached = JSON.parse(localStorage.getItem(KEY) || "null"); } catch { /* ignore */ }
    if (cached) paint(cached.fav);
    if (cached && Date.now() - cached.t < TTL) { if (!cached.fav) paint(null); return; }
    let alive = true;
    axios.get(`${API_URL}/settings`, { timeout: 15000 }).then((r) => {
      const fav = ok(r.data?.data?.settings?.favicon); try { localStorage.setItem(KEY, JSON.stringify({ t: Date.now(), fav })); } catch { /* ignore */ }
      if (alive) paint(fav);
    }).catch(() => { if (alive) paint(null); });
    return () => { alive = false; };
  }, [ownLogo]);
}
