/** Addresses behind the printed QR codes. `origin` is the address the app is served from (window.location.origin). */
const clean = (o: string) => o.replace(/\/+$/, "");
/** The code guests scan: opens the menu with the order button for ONE table. The secret token is what identifies the table. */
export const customerUrl = (origin: string, token: string) => `${clean(origin)}/t/?k=${encodeURIComponent(token)}`;
/** The code staff scan: opens the list of that table's orders (staff must be signed in). */
export const staffUrl = (origin: string, tableId: string) => `${clean(origin)}/table-orders/?id=${encodeURIComponent(tableId)}`;

/** A QR code as a PNG data address (loaded on demand so the library only ships to the screens that print). */
export async function qrPng(text: string, width = 600): Promise<string> {
  const QR = (await import("qrcode")).default;
  return QR.toDataURL(text, { errorCorrectionLevel: "M", margin: 1, width, color: { dark: "#111827", light: "#ffffff" } });
}
