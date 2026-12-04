"use client";
import { create } from "zustand";
interface T { id: number; kind: "ok" | "err" | "info"; text: string }
export const useToasts = create<{ items: T[]; push: (kind: T["kind"], text: string) => void; drop: (id: number) => void }>((set) => ({
  items: [],
  push: (kind, text) => { const id = Date.now() + Math.random(); set((s) => ({ items: [...s.items, { id, kind, text }] })); setTimeout(() => set((s) => ({ items: s.items.filter((t) => t.id !== id) })), 5000); },
  drop: (id) => set((s) => ({ items: s.items.filter((t) => t.id !== id) })),
}));
// Stable functions (no hook) so they can sit in effect deps safely.
export const toast = {
  ok: (t: string) => useToasts.getState().push("ok", t),
  err: (t: string) => useToasts.getState().push("err", t),
  info: (t: string) => useToasts.getState().push("info", t),
};
