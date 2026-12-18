// Which build is this? The same code is built three ways (web, tablet app, desktop app). The flag is fixed when the app is built
// (NEXT_PUBLIC_APP_MODE=tablet | desktop), so a tablet build can never show the dashboard, whatever URL is typed in.
export type AppMode = "web" | "tablet" | "desktop";
export const APP_MODE: AppMode = process.env.NEXT_PUBLIC_APP_MODE === "tablet" ? "tablet" : process.env.NEXT_PUBLIC_APP_MODE === "desktop" ? "desktop" : "web";
export const TABLET_BUILD = APP_MODE === "tablet";
/** A tablet or desktop app (not the website): no menu landing page, no device frame, printing goes straight to the printers. */
export const NATIVE_APP = APP_MODE !== "web";

/** Who may sign in on the tablet app (it only takes orders). The desktop app and the website allow every role. */
export const TABLET_ROLES = ["WAITER", "ADMIN", "MANAGER"];
export const tabletAllows = (role: string) => TABLET_ROLES.includes(role);
/** The only screens in the tablet app. Everything else (dashboard, kitchen, bar, home) is sent back to the tables. */
export const TABLET_PATHS = ["/floor", "/login"];
export const tabletPathOk = (path: string) => TABLET_PATHS.some((p) => path === p || path.startsWith(p + "/"));

/** Desktop app: go to a screen with a full page load (the pages are on this computer, so it is instant) instead of a client-side swap, which can leave a blank page on some machines. */
export function goTo(router: { push(p: string): void }, path: string) { if (APP_MODE === "desktop" && typeof location !== "undefined") location.assign(path); else router.push(path); }
