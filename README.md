# Little Sicily: restaurant app (littlesicily.nigittriple.com)

Static Next.js export (same stack and look as the warehouse). It talks to the same NigitTriple backend under `/restaurant`.

## Screens
| Who | Lands on | Can do |
|---|---|---|
| Everyone (no login) | `/` | The menu, in a tablet/phone frame on a desktop and full screen on a real tablet or phone. EN/IT switch, search, footer with review, social, allergens, privacy and staff login (the tablet and desktop apps skip this page and open on sign-in) |
| Waiter | `/floor/` | Table layout, tap a table, order from the menu with customer info, send to the kitchen, mark READY orders served |
| Kitchen | `/kitchen/` | The same tables with a badge of open orders, a chime on new orders (admin switch), tap a table to update each order |
| Manager | `/home/` | Choose Tables, Kitchen or Dashboard. Manages menu, tables, stock. Cannot add staff or change settings |
| Admin | `/home/` | Everything, plus staff, settings, email (Resend) |
| Accountant | `/admin/` | Dashboard only, view only: orders, reports, kitchen stock |

## Bar and kitchen, and printing the slips

**Where an order goes.** Every item is prepared at the **Kitchen** or the **Bar**. It is decided in this order: the item's own setting, its category's setting, its section's setting, then the section's name (Drinks, Wines, Beers, Cocktails, Coffee & Tea, Juices… go to the bar; everything else goes to the kitchen). Set it in **Admin → Menu** ("Prepared at" on a category or on one item); the menu list shows where each item goes.

**One send, one slip per station.** When the waiter (or a guest on the table QR code) sends an order with food and drinks, it becomes two tickets: one for the kitchen, one for the bar. Each has its own number, status, total and slip. Discounts, refunds and cancellations work on the ticket as before.

**Screens.** `/kitchen/` and `/bar/` show only their own station's tickets. A manager or admin sees both (tabs). A kitchen account can be locked to one station in **Admin → Staff → Works at**, so bar staff only see and update bar tickets.

**Printing.** The slip prints on the kitchen or bar screen itself, a few seconds after the waiter presses Send (the screen checks every 5 seconds). On the computer next to each printer:
1. Open `/kitchen/` (or `/bar/`) and tick **Print new … tickets on this device**. Use **Print a test slip** to check the paper.
2. For printing with no dialog, start Chrome or Edge with the printer as the default printer and the `--kiosk-printing` flag, for example `chrome.exe --kiosk-printing https://littlesicily.nigittriple.com/bar/`. Without the flag the browser asks to confirm each slip.
3. The slip is built for 80 mm till-roll paper. "Show prices on the slip" switches the prices and total on or off.

Only one screen prints each ticket (the server hands out the print once), a ticket is never printed twice by itself, and tickets that already existed before this was switched on are not printed. A jam or a lost slip: open the ticket and press **Print again** (counted, and written on the order's history). A screen that was off prints tickets that came in during the last 30 minutes when it comes back; older ones need **Print again**. Leave auto-print **off** on phones and on screens that are not next to the printer.

## Tablet app and desktop app (print over Wi-Fi)
An Android tablet app (tables and orders only, no dashboard) and a Windows desktop app (full screen, every role) send the kitchen and bar slips straight to the two Wi-Fi printers, set in **Admin → Settings → Printers**. Every screen has a **Home** button. See `apps/README.md` for setup, building and troubleshooting.

## QR codes (Admin → Tables)
Every table has two codes. Print them from the QR button on a table, or **Print customer QR codes / Print staff QR codes** for all tables (one 80 mm slip per table, like every other printout of the system).
| Code | Opens | Who |
|---|---|---|
| **Customer** | `/t/?k=<secret>`: the menu with an order button for that table, and the list of that table's orders with their status. No sign-in | Guests (stick it on the table) |
| **Staff** | `/table-orders/?id=<table>`: every order on that table today, its status, and who created it (a staff name, or **Guest**), with the buttons your role may press, and "Take an order" | Waiters, kitchen, managers (sign-in needed; keep behind the counter) |

- Guest orders arrive in the kitchen like any other, marked **Guest**. They are capped: 3 open guest orders per table, 25 lines, a maximum total, and 6 orders per device per 10 minutes. No phone number is collected; the name is optional.
- Prices always come from the server menu. Guests see only their own table's orders (no names).
- **New customer code** (in the QR window) replaces the secret: use it if a code was photographed or abused. The old printed code stops working at once.
- Menu lines with no price (the VAT / service charge notes) are shown as information and cannot be ordered.

## Load the menu (seed)
`cd backend && npm run seed:restaurant:menu -- --dry` shows the plan; without `--dry` it creates the 3 sections (Drinks, Food, Wines) with their groups, the 235 items with prices and allergens, kitchen stock rows at **0**, **9 tables** with QR secrets, and uploads the photos to R2. Safe to re-run (only adds what is missing). Flags: `--update` (reset prices/text), `--replace-images`, `--no-images`, `--tables=N`. Photos need R2: see `docs/CLOUDFLARE-R2-SETUP.md`.

## Deploy
1. **Backend** (Vercel): `npx prisma generate && npx prisma db push` (adds table QR secrets and the order source), then set `RESTAURANT_URL=https://littlesicily.nigittriple.com` and redeploy (CORS). Optional: `RESEND_API_KEY`.
2. **Frontend** (Cloudflare Pages): root directory `restaurant`, build command `npm run build`, output directory `out`, env `NEXT_PUBLIC_API_URL=https://<your-backend>/api/v1`. Add the custom domain `littlesicily.nigittriple.com`.
3. Sign in at `/login/` as the admin, then: Settings (name, logo, background photo, social links, Google review link) → Tables → Menu → Staff.
4. Email: Settings → Email. Paste the Resend key and a From address on a domain verified in Resend, then Send test.

## Notes
- The kitchen and floor screens refresh by polling (every 5 s and 8 s) because the backend is serverless. The chime needs one tap on the kitchen screen per page load (browser rule).
- Saving server calls: the public menu is kept on the device for 3 minutes; menu, tables, staff and settings lists for 10 minutes (per signed-in user). Any change you save empties that copy, and signing out wipes it. Live data (orders, kitchen feed, floor board, stock levels) is never served from the saved copy, only shown first while a fresh one loads.
- Menu prices and names on a ticket always come from the menu on the server; the waiter's screen cannot set a price.
- Removing a staff member removes their restaurant access and ends their restaurant session; their account and history stay.
- Tests: `npm test` (client helpers). Backend: `npx tsx tests/restaurantLogic.test.ts`, `restaurantHttp.test.ts`, `seedRestaurantMenu.test.ts`, `emailProvider.test.ts`.

## Stock controls
See `docs/RESTAURANT-CONTROLS.md` for transfers, the stock ledger, roles, recipes, stocktakes and the role dashboard.
