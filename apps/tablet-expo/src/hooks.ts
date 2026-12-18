import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { api, rs } from "./api";
import type { MenuData, Site } from "./shared/types";

export const DEFAULT_SITE: Site = { name: "Little Sicily", tagline: null, logo: null, background: null, tiktokUrl: null, instagramUrl: null, facebookUrl: null, googleReviewUrl: null, websiteUrl: null, allergensUrl: null, privacyUrl: null, currencySymbol: "₦" };

/** Runs `fn` now and every `ms` while the app is in front. */
export function usePoll(fn: () => void | Promise<void>, ms: number, on = true) {
  const ref = useRef(fn); ref.current = fn;
  useEffect(() => {
    if (!on) return;
    let t: ReturnType<typeof setInterval> | undefined;
    const start = () => { void ref.current(); t = setInterval(() => void ref.current(), ms); };
    const stop = () => { if (t) clearInterval(t); t = undefined; };
    start();
    const sub = AppState.addEventListener("change", (st) => { stop(); if (st === "active") start(); });
    return () => { stop(); sub.remove(); };
  }, [ms, on]);
}

const K_MENU = "rs_menu_app";
/** The menu: always asked fresh when the order screen opens; the last copy on the tablet is the fallback when the internet is down. */
export function useMenu() {
  const [data, setData] = useState<MenuData | null>(null); const [loading, setLoading] = useState(true); const [error, setError] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try { const r = await api.get(rs("/public/menu"), { timeout: 20000 }); setData(r.data.data); setError(false); AsyncStorage.setItem(K_MENU, JSON.stringify(r.data.data)).catch(() => {}); }
    catch { setError(true); try { const c = JSON.parse((await AsyncStorage.getItem(K_MENU)) || "null"); if (c) setData((d) => d ?? c); } catch { /* ignore */ } }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  return { data, loading, error, reload: load, site: data?.site ?? DEFAULT_SITE };
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;
/** A small message that fades out by itself. */
export function useToast() {
  const [t, setT] = useState<{ text: string; bad: boolean } | null>(null);
  const show = useCallback((text: string, bad = false) => { setT({ text, bad }); if (toastTimer) clearTimeout(toastTimer); toastTimer = setTimeout(() => setT(null), bad ? 5000 : 2500); }, []);
  return { toast: t, ok: (x: string) => show(x), err: (x: string) => show(x, true) };
}
