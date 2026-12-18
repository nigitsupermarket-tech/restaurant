import axios, { InternalAxiosRequestConfig } from "axios";
import { needsRefresh, isAuthFailure, safeRedirect } from "./session";
import { makeCache } from "./cache";

export const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api/v1";
const ACCESS = "rs_access", REFRESH = "rs_refresh";
const browser = typeof window !== "undefined";

export const tokens = {
  get access() { return browser ? localStorage.getItem(ACCESS) : null; },
  get refresh() { return browser ? localStorage.getItem(REFRESH) : null; },
  set(a: string, r?: string) { localStorage.setItem(ACCESS, a); if (r) localStorage.setItem(REFRESH, r); },
  clear() { localStorage.removeItem(ACCESS); localStorage.removeItem(REFRESH); },
};

// ── local data cache, per signed-in user ──
// Rarely-changing data (menu, tables, staff, settings) is kept in localStorage so screens and the 5-second kitchen poll
// do not ask the server again for what the device already has. ANY successful change empties it, and signing out wipes it.
export const MASTER_TTL = 10 * 60_000;
export const MENU_KEY = "rs_menu3"; // bumped when the old copies held another brand's logo
const uid = (): string | null => { if (!browser) return null; try { return JSON.parse(localStorage.getItem("rs_me") || "null")?.id ?? null; } catch { return null; } };
const cache = () => { const u = uid(); return browser && u ? makeCache(localStorage, u) : null; };
export const bustCache = () => { cache()?.bustAll(); if (browser) try { localStorage.removeItem(MENU_KEY); } catch { /* ignore */ } };
export const cacheRead = (key: string) => cache()?.getStale(key);
export const cacheWrite = (key: string, v: unknown) => cache()?.set(key, v);

export const api = axios.create({ baseURL: API_URL, timeout: 30000, headers: { "Content-Type": "application/json" } });

// This app has its OWN login (body tokens, own refresh slot on the server: app = RESTAURANT).
let refreshing: Promise<string> | null = null;
function refreshSession(): Promise<string> {
  refreshing ??= (async () => {
    let lastErr: any;
    for (let attempt = 0; attempt < 2; attempt++) {
      const used = tokens.refresh;
      if (!used) throw Object.assign(new Error("No session"), { response: { status: 401 } });
      try {
        const r = await axios.post(`${API_URL}/auth/refresh-token`, { refreshToken: used, app: "RESTAURANT" }, { timeout: 30000 });
        tokens.set(r.data.data.accessToken, r.data.data.refreshToken);
        return r.data.data.accessToken as string;
      } catch (e) {
        lastErr = e;
        if (!(isAuthFailure(e) && tokens.refresh && tokens.refresh !== used)) break; // another tab rotated it: retry with theirs
      }
    }
    throw lastErr;
  })().finally(() => { refreshing = null; });
  return refreshing;
}

export function goLogin() {
  bustCache(); tokens.clear();
  if (!browser || location.pathname.startsWith("/login")) return;
  const back = safeRedirect(location.pathname + location.search);
  location.href = back ? `/login/?redirect=${encodeURIComponent(back)}` : "/login/";
}

api.interceptors.request.use(async (cfg: InternalAxiosRequestConfig) => {
  if (!(cfg.url ?? "").includes("/auth/") && tokens.refresh && needsRefresh(tokens.access, Date.now(), 5 * 60_000)) await refreshSession().catch(() => {});
  const t = tokens.access;
  if (t) cfg.headers.Authorization = `Bearer ${t}`;
  return cfg;
});
api.interceptors.response.use((r) => r, async (error) => {
  const cfg = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
  const url = cfg?.url ?? "";
  if (error.response?.status !== 401 || cfg._retry || url.includes("/auth/")) return Promise.reject(error);
  cfg._retry = true;
  try { const t = await refreshSession(); cfg.headers.Authorization = `Bearer ${t}`; return api(cfg); }
  catch (e) { if (isAuthFailure(e)) goLogin(); return Promise.reject(isAuthFailure(e) ? error : e); }
});

/** Keep the session alive while a screen stays open all shift (the kitchen tablet never closes). */
export function startSessionKeeper() {
  const tick = () => { if (tokens.refresh && needsRefresh(tokens.access, Date.now(), 10 * 60_000)) refreshSession().catch((e) => { if (isAuthFailure(e)) goLogin(); }); };
  const onVis = () => { if (document.visibilityState === "visible") tick(); };
  document.addEventListener("visibilitychange", onVis);
  const t = setInterval(tick, 4 * 60_000); tick();
  return () => { document.removeEventListener("visibilitychange", onVis); clearInterval(t); };
}

export const rs = (p: string) => `/restaurant${p}`;
export const get = async <T = any>(url: string, params?: any, opts?: { ttl?: number }): Promise<T> => {
  const c = opts?.ttl ? cache() : null; const key = url + (params ? `?${JSON.stringify(params)}` : "");
  if (c) { const hit = c.get(key, opts!.ttl!); if (hit !== undefined) return hit as T; }
  const d = (await api.get(url, { params })).data.data; c?.set(key, d); return d;
};
const changed = <T,>(r: { data: { data: T } }) => { bustCache(); return r.data.data; };
export const post = async <T = any>(url: string, body?: any): Promise<T> => changed(await api.post(url, body));
export const put = async <T = any>(url: string, body?: any): Promise<T> => changed(await api.put(url, body));
export const patch = async <T = any>(url: string, body?: any): Promise<T> => changed(await api.patch(url, body));
export const del = async <T = any>(url: string): Promise<T> => changed(await api.delete(url));
export const upload = async <T = any>(url: string, form: FormData): Promise<T> => changed(await api.post(url, form, { headers: { "Content-Type": "multipart/form-data" }, timeout: 120000 }));
