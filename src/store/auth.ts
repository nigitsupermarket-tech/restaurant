"use client";
import { create } from "zustand";
import { get, post, tokens, rs, api, bustCache } from "@/lib/api";
import { isAuthFailure } from "@/lib/session";
import type { Me } from "@/lib/types";

const ME = "rs_me";
const stored = (): Me | null => { try { return JSON.parse(localStorage.getItem(ME) || "null"); } catch { return null; } };
const keep = (me: Me | null) => { try { me ? localStorage.setItem(ME, JSON.stringify(me)) : localStorage.removeItem(ME); } catch { /* ignore */ } };

interface S { me: Me | null; ready: boolean; loading: boolean; boot: () => Promise<void>; login: (email: string, password: string) => Promise<Me>; logout: () => Promise<void> }

export const useAuth = create<S>((set) => ({
  me: null, ready: false, loading: false,
  boot: async () => {
    if (!tokens.access && !tokens.refresh) { set({ ready: true, me: null }); return; }
    const cached = stored(); if (cached) set({ me: cached, ready: true });
    try { const me = await get<Me>(rs("/me")); keep(me); set({ me, ready: true }); }
    catch (e) { if (isAuthFailure(e)) { tokens.clear(); keep(null); set({ me: null, ready: true }); } else set({ me: cached, ready: true }); }
  },
  login: async (email, password) => {
    set({ loading: true });
    try {
      const d = await post<{ accessToken: string; refreshToken: string }>("/auth/login", { email, password, app: "RESTAURANT" });
      tokens.set(d.accessToken, d.refreshToken);
      const me = await get<Me>(rs("/me")); keep(me); set({ me, ready: true }); return me;
    } finally { set({ loading: false }); }
  },
  logout: async () => { try { await api.post("/auth/logout", { app: "RESTAURANT" }); } catch { /* token may be dead already */ } bustCache(); tokens.clear(); keep(null); set({ me: null }); },
}));
