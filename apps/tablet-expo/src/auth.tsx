import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { api, clearTokens, get, hasSession, loadTokens, post, rs, saveTokens, setOnSignedOut } from "./api";
import { isAuthFailure } from "./shared/session";
import type { Me } from "./shared/types";

/** Who may sign in on the tablet app (it only takes orders). */
export const TABLET_ROLES = ["WAITER", "ADMIN", "MANAGER"];
export const tabletAllows = (role: string) => TABLET_ROLES.includes(role);
const K_ME = "rs_me";

interface Auth { me: Me | null; ready: boolean; busy: boolean; login(email: string, password: string): Promise<void>; logout(): Promise<void> }
const Ctx = createContext<Auth>(null as unknown as Auth);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<Me | null>(null); const [ready, setReady] = useState(false); const [busy, setBusy] = useState(false);
  const keep = async (m: Me | null) => { try { m ? await AsyncStorage.setItem(K_ME, JSON.stringify(m)) : await AsyncStorage.removeItem(K_ME); } catch { /* ignore */ } };

  useEffect(() => {
    setOnSignedOut(() => { setMe(null); void keep(null); });
    (async () => {
      await loadTokens();
      if (!hasSession()) { setReady(true); return; }
      let cached: Me | null = null; try { cached = JSON.parse((await AsyncStorage.getItem(K_ME)) || "null"); } catch { /* ignore */ }
      if (cached && tabletAllows(cached.role)) { setMe(cached); setReady(true); }   // open at once from the last sign-in, confirm in the background
      try { const m = await get<Me>(rs("/me")); if (!tabletAllows(m.role)) throw Object.assign(new Error("role"), { response: { status: 403 } }); await keep(m); setMe(m); }
      catch (e) { if (isAuthFailure(e)) { await clearTokens(); await keep(null); setMe(null); } else setMe(cached && tabletAllows(cached.role) ? cached : null); }
      setReady(true);
    })();
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setBusy(true);
    try {
      const d = await post<{ accessToken: string; refreshToken: string }>("/auth/login", { email, password, app: "RESTAURANT" });
      await saveTokens(d.accessToken, d.refreshToken);
      const m = await get<Me>(rs("/me"));
      if (!tabletAllows(m.role)) { try { await api.post("/auth/logout", { app: "RESTAURANT" }); } catch { /* ignore */ } await clearTokens(); throw new Error("This tablet app is for waiters and admins. Please use the kitchen or bar screen on the web app."); }
      await keep(m); setMe(m);
    } finally { setBusy(false); }
  }, []);
  const logout = useCallback(async () => { try { await api.post("/auth/logout", { app: "RESTAURANT" }); } catch { /* token may be dead already */ } await clearTokens(); await keep(null); setMe(null); }, []);

  const v = useMemo(() => ({ me, ready, busy, login, logout }), [me, ready, busy, login, logout]);
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}
