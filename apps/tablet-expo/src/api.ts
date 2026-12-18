// Talks to the restaurant backend. The sign-in is this app's own (app = RESTAURANT), tokens are kept on the device.
import axios, { InternalAxiosRequestConfig } from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { isAuthFailure, needsRefresh } from "./shared/session";

// Accepts "https://host", "https://host/" or "https://host/api/v1" and always ends up with ".../api/v1".
export function normalizeApiUrl(u: string): string {
  let x = (u ?? "").trim().replace(/\/+$/, "");
  if (!x) return "";
  if (!/^https?:\/\//i.test(x)) x = "https://" + x;
  return /\/api\/v1$/i.test(x) ? x : x.replace(/\/api$/i, "") + "/api/v1";
}
const envUrl = process.env.EXPO_PUBLIC_API_URL ?? "";
const DEFAULT_URL = /YOUR-BACKEND/i.test(envUrl) ? "" : normalizeApiUrl(envUrl);
export let API_URL = DEFAULT_URL;
const K_ACCESS = "rs_access", K_REFRESH = "rs_refresh", K_API = "rs_api";
let access: string | null = null, refresh: string | null = null, onSignedOut: () => void = () => {};

export const setOnSignedOut = (f: () => void) => { onSignedOut = f; };
export const hasSession = () => !!(access || refresh);
export async function loadTokens() { const r = await AsyncStorage.multiGet([K_ACCESS, K_REFRESH, K_API]); access = r[0][1]; refresh = r[1][1]; if (r[2][1]) setApiUrl(r[2][1], false); }
/** Change the server this device talks to (saved on the device, so no rebuild is needed). */
export function setApiUrl(u: string, save = true) { API_URL = normalizeApiUrl(u); api.defaults.baseURL = API_URL; if (save) AsyncStorage.setItem(K_API, API_URL).catch(() => {}); return API_URL; }
export async function saveTokens(a: string, r?: string) { access = a; if (r) refresh = r; await AsyncStorage.multiSet([[K_ACCESS, a], ...(r ? [[K_REFRESH, r] as [string, string]] : [])]); }
export async function clearTokens() { access = null; refresh = null; await AsyncStorage.multiRemove([K_ACCESS, K_REFRESH]); }

export const api = axios.create({ baseURL: API_URL || undefined, timeout: 30000, headers: { "Content-Type": "application/json" } });

let refreshing: Promise<string> | null = null;
function refreshSession(): Promise<string> {
  refreshing ??= (async () => {
    if (!refresh) throw Object.assign(new Error("No session"), { response: { status: 401 } });
    const r = await axios.post(`${API_URL}/auth/refresh-token`, { refreshToken: refresh, app: "RESTAURANT" }, { timeout: 30000 });
    await saveTokens(r.data.data.accessToken, r.data.data.refreshToken);
    return r.data.data.accessToken as string;
  })().finally(() => { refreshing = null; });
  return refreshing;
}
async function signedOut() { await clearTokens(); onSignedOut(); }

api.interceptors.request.use(async (cfg: InternalAxiosRequestConfig) => {
  if (!(cfg.url ?? "").includes("/auth/") && refresh && needsRefresh(access, Date.now(), 5 * 60_000)) await refreshSession().catch(() => {});
  if (access) cfg.headers.Authorization = `Bearer ${access}`;
  return cfg;
});
api.interceptors.response.use((r) => r, async (error) => {
  const cfg = error.config as InternalAxiosRequestConfig & { _retry?: boolean };
  if (error.response?.status !== 401 || !cfg || cfg._retry || (cfg.url ?? "").includes("/auth/")) return Promise.reject(error);
  cfg._retry = true;
  try { const t = await refreshSession(); cfg.headers.Authorization = `Bearer ${t}`; return api(cfg); }
  catch (e) { if (isAuthFailure(e)) await signedOut(); return Promise.reject(isAuthFailure(e) ? error : e); }
});

export const rs = (p: string) => `/restaurant${p}`;
export const get = async <T = any>(url: string, params?: any): Promise<T> => (await api.get(url, { params })).data.data;
export const post = async <T = any>(url: string, body?: any): Promise<T> => (await api.post(url, body)).data.data;
export const patch = async <T = any>(url: string, body?: any): Promise<T> => (await api.patch(url, body)).data.data;
