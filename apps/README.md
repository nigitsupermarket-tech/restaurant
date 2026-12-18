# Little Sicily: tablet app and desktop app

Two apps wrap the same restaurant web app. Both send the order slips **straight to the two Wi-Fi printers**, so the backend (Vercel) never has to reach anything in the restaurant.

| App | For | Who can sign in | Screens |
|---|---|---|---|
| **Tablet** (`apps/tablet-expo`, Expo / React Native, Android `.apk`) | Waiters' tablets | Waiter, Manager, Admin | Tables only: pick a table, take the order, **Print**. No dashboard, no kitchen or bar screen |
| **Desktop** (`apps/desktop`, Windows installer) | The NextGen dual-screen POS | Everyone | The same as the website, full screen (no tablet frame). **Ctrl+N** opens a second window on the other monitor, **F11** toggles full screen |

## How printing works
1. The waiter sends the order. The server splits it into a **kitchen ticket** and a **bar ticket** (as before).
2. The app shows both tickets with a **Print** button each (and **Print all**). Open orders have a Print button too.
3. The app builds the 80 mm slip (ESC/POS) and sends it over the Wi-Fi to that station's printer: kitchen slip to the kitchen printer, bar slip to the bar printer. The slip says **KITCHEN** or **BAR** in large white-on-black letters, grows as long as the order needs (long names wrap), ends with **Developed by www.calstins.com** and the printer cuts the paper.
4. The first press is the real print. Pressing again prints another copy marked **REPRINT #n** and written on the order's history.

The tablets, the POS computer and both printers must be on the **same restaurant Wi-Fi / router**. The internet is only needed to sign in and to save and read orders.

## One-time setup
1. **Give each printer a fixed address.** Print the printer's self-test page (usually: hold FEED while switching on) to read its IP address, then reserve that address for the printer in the router (or set a static IP on the printer). Raw printing port is **9100** (the Xprinter default).
2. **Backend:** `npx prisma generate && npx prisma db push` (adds the four printer fields) and redeploy. The backend now also accepts the apps' local addresses for CORS (`https://localhost` and `http://127.0.0.1:47831`); nothing else to set.
3. **Enter the printers once:** on the website or the desktop app, **Admin -> Settings -> Printers**. Type the kitchen and bar address (port empty = 9100) and press **Print a test slip** (the test works from the apps, which are on the Wi-Fi). Save.
4. Install the apps and sign in.

## Building the apps
**Tablet (Android APK): the easy way is Expo's cloud build.** Full steps, and the build-on-your-own-PC way, are in `apps/tablet-expo/README.md`. In short:
```powershell
cd apps\tablet-expo
npm install
npm install -g eas-cli
eas login
eas init
eas build -p android --profile preview      # before this, put your backend address in eas.json
```
**Desktop (Windows installer):**
```powershell
cd apps\desktop
npm install
$env:NEXT_PUBLIC_API_URL = "https://YOUR-BACKEND.vercel.app/api/v1"
npm run dist                                  # the installer is in apps\desktop\dist\
```
`npm start` (after `npm run build:web`) runs it without installing; `npm run kiosk` starts it in true full-screen kiosk mode. The installer is not code-signed, so Windows SmartScreen may show "More info -> Run anyway" the first time.

**GitHub Actions** can build both: add the repository variable `LS_API_URL` (Settings -> Secrets and variables -> Actions -> Variables), then Actions -> Little Sicily apps -> Run workflow, and download the files from the run.

## What is where
- `src/lib/escpos.ts`: the 80 mm slip (48 columns, wrapping, banner, footer, cut, logo). Tested in `tests/escpos.test.ts`.
- `src/lib/printBridge.ts`: sends the bytes (Electron on the desktop, browser print on the website).
- `apps/tablet-expo/`: the tablet app. It has its own screens and its own socket code, and shares the slip builder with the web app (copied by `npm run sync:shared`).
- `apps/desktop/printClient.js`, `main.js`, `preload.js`: the Windows side. `npm test` there prints a slip to a fake printer and checks every byte.
- `NEXT_PUBLIC_APP_MODE=desktop` (set by `npm run build:desktop`) makes the web code behave as the desktop app (no menu landing page, no tablet frame, direct printing).

## Good to know
- **Accents:** the slip uses printer code page 850 (all Italian accents). If an accented letter looks wrong on your printer, tell me the model and I will switch the code page. The naira sign is not in any printer code page, so prices print as `N12,000`.
- **Prices on the slip** follow the "Show prices on the slip" switch on the kitchen / bar screen (on by default).
- **Guests ordering from the table QR code:** their orders appear on the tickets like any other, but nothing prints by itself unless someone presses **Print** (tablet or desktop), or the desktop's kitchen/bar screen has "Print new tickets on this device" switched on.
- **Printer not answering:** the app says which printer and address it could not reach. Check it is on, on the same Wi-Fi, and that the address in Settings is the printer's current one.
- **Internet down:** orders cannot be saved or read, but printing itself only needs the local Wi-Fi (the app remembers the last printer addresses).

## Latest changes

- **Full screen by default** on the desktop app. Start with `--windowed` to open in a normal window. A small tab at the top centre slides down the menu (Home, Full screen, Minimize, Close app, Sign out). The web app has the same menu; browsers only enter full screen after a tap.
- **Menu grid cards** with image, price and description, touch friendly. Grid is the default on desktop, list on web; use the toggle to switch.
- **Guest or Customer details** when sending an order (details are optional).
- **Order sheet** is a centred card with margins on desktop and large tablets.
- **Bar tickets** are waiting → ready to serve → served (no "preparing" step). Same on the Android app.
- **Admin → Settings → Products on the menu**: show all products (default, including zero stock) or only products in stock. Stock amounts are never shown on the menu.
- **All printouts are 80 mm**, including the QR table sheet.
- Backend: run `npx prisma db push` after updating, then redeploy.
- Clear orders and history, keep products: `npm run clear:restaurant` (dry run), then `npm run clear:restaurant -- --yes`. Add `--stock-history` to also clear stock movements. Back up the database first.

## White screen on a fast Windows PC
The desktop app now redraws and reloads itself if a window goes blank or its page crashes, and "Tables" does a full page load. If a machine still shows white, start the app with the environment variable `LS_SAFE_GFX=1` (turns graphics acceleration off).
