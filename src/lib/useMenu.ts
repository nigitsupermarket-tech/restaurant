"use client";
import { useEffect, useState } from "react";
import axios from "axios";
import { API_URL, rs, MENU_KEY } from "./api";
import { isFresh } from "./cache";
import type { MenuData, Site } from "./types";

export const DEFAULT_SITE: Site = { name: "Little Sicily", tagline: null, logo: null, background: null, tiktokUrl: null, instagramUrl: null, facebookUrl: null, googleReviewUrl: null, websiteUrl: null, allergensUrl: null, privacyUrl: null, currencySymbol: "₦" };
const MENU_TTL = 3 * 60_000; // guests and staff reopen the menu all day: within 3 minutes the saved copy is used and the server is not asked
const read = (): { t: number; d: MenuData } | null => { try { return JSON.parse(localStorage.getItem(MENU_KEY) || "null"); } catch { return null; } };

/** The public menu. Shown instantly from the last copy on this device, refreshed quietly. If the restaurant has no logo of its own, the NigitTriple logo is used so the brand is always there. */
export function useMenu() {
  const [data, setData] = useState<MenuData | null>(null); const [error, setError] = useState(false); const [loading, setLoading] = useState(true);
  const load = async () => {
    try {
      const r = await axios.get(`${API_URL}${rs("/public/menu")}`, { timeout: 20000 });
      const d: MenuData = r.data.data;
      if (!d.site.logo) { try { const s = await axios.get(`${API_URL}/settings`, { timeout: 10000 }); const l = s.data?.data?.settings?.logo; if (typeof l === "string" && /^https?:\/\//.test(l)) d.site.logo = l; } catch { /* no fallback logo */ } }
      setData(d); setError(false); try { localStorage.setItem(MENU_KEY, JSON.stringify({ t: Date.now(), d })); } catch { /* ignore */ }
    } catch { setError(true); } finally { setLoading(false); }
  };
  useEffect(() => { const c = read(); if (c) { setData(c.d); setLoading(false); if (isFresh(c.t, MENU_TTL)) return; } load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);
  return { data, loading, error, reload: load, site: data?.site ?? DEFAULT_SITE };
}
