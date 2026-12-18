# Little Sicily tablet/desktop/printing Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox syntax.

**Goal:** Tablet (Android) and desktop (Windows) apps that print kitchen/bar 80 mm slips over Wi-Fi, plus Home navigation and the Little Sicily logo.

**Architecture:** Existing static Next.js export is wrapped by Capacitor (Android) and Electron (Windows). A `PrintBridge` in the web code sends raw ESC/POS bytes to the printer IP via a native TCP plugin / Electron IPC; plain browsers keep the iframe print. Printer IPs live in `RestaurantSetting`.

**Tech Stack:** Next.js 16 static export, TypeScript, Capacitor 6 (Java plugin), Electron, Prisma/Mongo, tsx tests.

**Spec:** `docs/superpowers/specs/2026-12-16-tablet-desktop-printing-design.md`

## Global Constraints
- Slip width 80 mm = 48 columns (Font A); partial cut at the end; footer text exactly `Developed by www.calstins.com`.
- Printer port default `9100`; fields `kitchenPrinterIp`, `kitchenPrinterPort`, `barPrinterIp`, `barPrinterPort`.
- Tablet build flag `NEXT_PUBLIC_APP_MODE=tablet`; no admin dashboard in that build.
- No "NigitTriple" text visible client side.
- Backend change additive only (`prisma db push`).

## Review Focus
- Very long item names / notes wrap, never truncate (test in Task 3).
- Accented Italian names (è, à, ò) print legibly (test in Task 3: CP858 mapping).
- Printer unreachable: user sees a clear error, order is not lost (Task 5).
- Empty/invalid printer IP: print buttons explain "set the printer in Settings" (Task 5).
- Waiter on tablet cannot reach `/admin/` (Task 6).

### Task 1: Backend printer settings
**Files:** Modify `backend/prisma/schema.prisma`, `backend/src/controllers/restaurant.controller.ts`; Test `backend/tests/restaurantPrinters.test.ts`
**Produces:** settings JSON includes the four printer fields.
- [ ] Test `cleanPrinter(ip, port)` accepts IPv4/hostname, port 1-65535 (default 9100), rejects junk.
- [ ] Add fields to `RestaurantSetting`; whitelist in `putSettings`; export `cleanPrinter` from `lib/restaurantStations.ts`.
- [ ] Run the new test.

### Task 2: Logo, icons, Home navigation (web)
**Files:** Create `public/brand/logo-black.png`, `logo-white.png`; Modify `Logo.tsx`, `Guard.tsx`, `AdminShell.tsx`, `app/layout.tsx`, `manifest.webmanifest`, icons, `settings/page.tsx`, `useMenu.ts`
**Produces:** `LogoMark` uses bundled logos (white when `light`); `homePathFor(role)` in `lib/menu.ts`; Home button in Guard header and AdminShell.
- [ ] Test `homePathFor("WAITER") === "/floor/"`, ADMIN/MANAGER `"/home/"`.
- [ ] Implement, generate icons with Pillow.

### Task 3: ESC/POS slip builder
**Files:** Create `src/lib/escpos.ts`; Test `tests/escpos.test.ts`
**Produces:** `wrapText(s, cols): string[]`, `slipBytes(o: PrintOrder, opts: PrintOpts & {logo?: Uint8Array}): Uint8Array`.
- [ ] Tests: wrap long word/long name; line count grows with items; contains KITCHEN/BAR banner, footer string, cut command `1D 56 42 00`; `è` encodes to 0x8A.
- [ ] Implement.

### Task 4: PrintBridge
**Files:** Create `src/lib/printBridge.ts`; Modify `printTicket.ts`
**Produces:** `printToStation(o, station, opts, settings): Promise<void>`; `isNativeApp(): boolean`.
- [ ] Implement native (Capacitor `TcpPrinter.send({host,port,data(base64)})`), Electron (`window.littleSicily.print`), browser fallback.

### Task 5: Print UI and printer settings
**Files:** Modify `floor/table/page.tsx`, `StationScreen.tsx`, `OrdersPanel.tsx`, `admin/settings/page.tsx`, `lib/types.ts`
- [ ] Result sheet after Send with per-ticket Print and Print all; Print on open orders; printer card in Settings with test slip.

### Task 6: Tablet mode
**Files:** Modify `app/page.tsx`, `Guard.tsx`, `app/login/page.tsx`, `lib/menu.ts`
- [ ] With `NEXT_PUBLIC_APP_MODE=tablet`: `/` redirects to `/login/` or `/floor/`; roles other than waiter/admin refused; `/admin/` blocked.

### Task 7: Android + Electron projects, CI, README
**Files:** Create `android/*` (Capacitor config, TcpPrinter plugin), `electron/*`, `.github/workflows/build-apps.yml`, update `README.md`.
- [ ] Electron main/preload with `net` socket; Capacitor Java plugin with socket; workflow builds both.

### Task 8: Verification
- [ ] `npm run type-check`, `npm test`, `next build`, fake TCP printer test of `slipBytes`, backend test, zip.
