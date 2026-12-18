# Little Sicily: tablet app, desktop app, Wi-Fi slip printing (design)

Approved by Caleb in chat, 2026-12-16.

## Intent
Little Sicily (a separate business from NigitTriple) runs a NextGen dual-screen POS (Windows), Android tablets and two Wi-Fi Xprinter 80 mm thermal printers. Staff must take table orders on tablets and print separate kitchen and bar slips over the restaurant Wi-Fi.

## Goals
1. Android tablet app: no dashboard, opens on Tables, login for waiters and admins only, place order, then print buttons.
2. Windows desktop app (Electron): same screens as the web app, full screen, no device frame, all roles.
3. A Home button on Tables, Kitchen, Bar and Dashboard screens (web and desktop).
4. Little Sicily logo (white and black versions) everywhere: favicon, app icons, headers, login; NigitTriple removed from client side.
5. 80 mm slip with KITCHEN or BAR banner, table, order number, waiter, items (word-wrapped, any length), optional prices, "Developed by www.calstins.com", paper cut.
6. Kitchen printer and bar printer addresses are set once in Admin -> Settings (web/desktop), not in the tablet app.

## Non-goals
- No server-side or unattended printing (guest QR orders print when a staff member presses Print). Backend stays on Vercel.
- No admin dashboard in the Android app.
- No offline order taking.

## Constraints
- The backend is serverless and cannot reach LAN printers; browsers cannot open raw TCP. Printing is done by the app on the device: raw ESC/POS over TCP, port 9100 (default), straight to the printer IP.
- Tablets, POS desktop and printers share the same LAN; printers need fixed IPs.
- No Android SDK or Windows in the build sandbox: the apps ship as projects plus a GitHub Actions workflow that builds the APK and the Windows installer.

## Approaches considered
- A. Capacitor (Android) + Electron (desktop) wrapping the existing static Next.js export, with a native TCP print bridge. **Chosen**: reuses 100% of the UI, direct LAN printing works.
- B. PWA only: cannot open TCP sockets to printers. Rejected.
- C. Rewrite in React Native: duplicates every screen. Rejected.
- D. Print server on the LAN fed by the backend: needed only for unattended printing, which is out of scope.

## Design
- **Web code** (`restaurant/src`): one `PrintBridge` abstraction. In the Capacitor app it calls a native `TcpPrinter` plugin; in Electron it calls `window.littleSicily.print` (preload IPC); in a plain browser it falls back to the existing iframe print. App mode is detected at runtime (`Capacitor.isNativePlatform()`, `window.littleSicily`).
- **Slip**: `escpos.ts` builds the byte stream (init, code page, centered bold double-height banner, word-wrapped lines at 48 columns, feed, partial cut). Pure function with unit tests. The logo is printed as an ESC/POS raster image on native apps.
- **Printer addresses**: `kitchenPrinterIp/Port`, `barPrinterIp/Port` fields on `RestaurantSetting`, edited in Admin -> Settings with a "Print a test slip" button per printer; served in `GET /restaurant/settings` to signed-in staff.
- **Order flow**: Send order -> server returns kitchen/bar tickets -> a result sheet lists them with Print (per ticket) and Print all; open orders also have Print. Printing goes through the existing `reprint` endpoint so counts and history are kept.
- **Tablet mode**: build flag `NEXT_PUBLIC_APP_MODE=tablet` makes `/` redirect to `/login/` or `/floor/`, hides dashboard links and the public menu for that build, and the Guard blocks `/admin/`.
- **Navigation**: a Home button in the shared Guard header and the admin shell (to `/home/`; waiters, whose home is the tables screen, go to `/floor/`).
- **Logo**: `public/brand/logo-black.png` and `logo-white.png` are the default (white on dark, black on light); a logo uploaded in Settings still overrides. Favicon, apple-touch icon, 192/512 icons and the app launcher icons are generated from the black logo on white.

## Left to the builder
Exact layout of the print result sheet and the Settings printer card; Gradle/Electron versions; code-page handling for accented Italian names.

> **Update (16 Dec 2026):** at the owner's request the Android tablet app was rebuilt as an Expo / React Native app (`apps/tablet-expo`) instead of the Capacitor wrapper described below. The desktop (Electron) app and the printing design are unchanged.
