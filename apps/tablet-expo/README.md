# Little Sicily: tablet app (Expo / React Native)

For the waiters' Android tablets. Three screens only: **sign-in -> Tables -> a table's order screen**. No dashboard, no kitchen or bar screen. Waiters, managers and admins can sign in; other roles are refused.
After **Send order**, each ticket (kitchen / bar) has a **Print** button, plus **Print all**. Open orders have **Print** / **Print again**. Slips go straight to the right Wi-Fi printer (kitchen slip to the kitchen printer, bar slip to the bar printer). The two printer addresses are set once in the web / desktop **Admin -> Settings -> Printers**, never in this app.

## Get the APK, the easy way (Expo's cloud build, nothing to install but Node)
1. In `eas.json` replace both `https://YOUR-BACKEND.vercel.app/api/v1` with your backend address.
2. Make a free account at expo.dev, then in this folder:
```bash
npm install
npm install -g eas-cli
eas login
eas init            # once: links the app to your Expo account
eas build -p android --profile preview
```
3. When the build finishes (about 10-15 minutes) EAS prints a link and a QR code. Open the link on the tablet (or download the `.apk` and copy it over), allow "install unknown apps" once, and install.

Printing uses a native TCP socket, so the app **cannot run in the Expo Go app**; it needs this build (a "development build" or the APK above).

## Build on your own PC instead (needs Android Studio / JDK 17)
```bash
npm install
set EXPO_PUBLIC_API_URL=https://YOUR-BACKEND.vercel.app/api/v1     (PowerShell: $env:EXPO_PUBLIC_API_URL="https://...")
npx expo prebuild --platform android
cd android
.\gradlew.bat assembleRelease
```
The APK is in `android\app\build\outputs\apk\release\`. (The same steps run in GitHub Actions: see `.github/workflows/little-sicily-apps.yml`.)

## Trying it while you change things
```bash
npm install
npx expo run:android     # a tablet or emulator connected, builds and starts a development version
```

## How it is put together
- `App.tsx`: the three screens and the Android back button (back from a table goes to the tables).
- `src/screens/`: `Login`, `Floor` (tables), `Table` (menu, order, sent sheet, open orders), `OrderCards`.
- `src/print.ts` + `src/printNet.ts`: ask the server to count the print (`POST /orders/:id/print`: the first press is the real print, later presses are marked reprints), build the 80 mm slip, and send it over TCP port 9100. Only printers on the local network can be reached.
- `src/shared/`: the slip builder (`escpos.ts`), printer rules, menu / cart helpers and types. These are **copied from the web app's `src/lib`** so both apps print exactly the same slip. After changing one of those files in the web app, run `npm run sync:shared`.
- `src/logoRaster.ts`: the logo as ready-made printer bytes (printed at the top of every slip).
- `npm test` prints slips to a fake printer and checks the bytes; `npm run typecheck` checks the types.

## First-run checklist
1. Give both printers fixed IP addresses (router "DHCP reservation"), on the same Wi-Fi as the tablets.
2. On the web or desktop app: Admin -> Settings -> Printers: type the kitchen and bar addresses, press **Print a test slip** for each, then Save.
3. On the tablet: sign in as a waiter, open a table, add a kitchen dish and a drink, Send, press **Print all**. The dish prints in the kitchen and the drink at the bar.

## Latest changes
Bar tickets use waiting → ready to serve → served. Orders can be sent as Guest or with optional customer details. The order sheet is centred on wide tablets and product images show on menu cards. Run `npm run sync:shared` after changing shared web code.

**Server address:** if login says 404, the app is pointing at the wrong address. On the login screen tap *Server*, enter your backend (e.g. `https://your-backend.vercel.app`, `/api/v1` is added for you) and tap Save. It is remembered on the device. Also replace `YOUR-BACKEND` in `eas.json` before building.

## Look
The Android app now follows the website's mobile design: photo + green gradient sign-in, light Tables page, the dark menu screen (photo under a black layer, glass top bar, condensed capitals, grid/list, EN/IT), black bottom bar and dark order sheets. The menu bar is hidden: tap the small tab at the top centre (Tables, Sign out). Fonts: Montserrat and Barlow Condensed.
