"use client";
import { create } from "zustand";

/** Asks the guide to open. `route` is the guide to run on the page the person is already on. */
interface S { request: { route: string; nonce: number } | null; ask: (route: string) => void; clear: () => void }
export const useGuide = create<S>((set) => ({
  request: null,
  ask: (route) => set({ request: { route, nonce: Date.now() } }),
  clear: () => set({ request: null }),
}));
