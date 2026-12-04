# Little Sicily: restaurant app (littlesicily.nigittriple.com)

Static Next.js export (same stack and look as the warehouse). It talks to the same NigitTriple backend under `/restaurant`.

## Screens
| Who | Lands on | Can do |
|---|---|---|
| Everyone (no login) | `/` | The menu, in a tablet/phone frame on a desktop and full screen on a real tablet or phone. EN/IT switch, search, footer with review, social, allergens, privacy and staff login |
| Waiter | `/floor/` | Table layout, tap a table, order from the menu with customer info, send to the kitchen, mark READY orders served |
| Kitchen | `/kitchen/` | The same tables with a badge of open orders, a chime on new orders (admin switch), tap a table to update each order |
| Manager | `/home/` | Choose Tables, Kitchen or Dashboard. Manages menu, tables, stock. Cannot add staff or change settings |
| Admin | `/home/` | Everything, plus staff, settings, email (Resend) |
| Accountant | `/admin/` | Dashboard only, view only: orders, reports, kitchen stock |

## QR codes (Admin → Tables)
Every table has two codes. Print them from the QR button on a table, or **Print customer QR codes / Print staff QR codes** for all tables (A4 sheets, 2 per row).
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
