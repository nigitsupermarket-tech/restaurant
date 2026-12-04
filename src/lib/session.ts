// Session helpers (pure, so they are unit-tested).

/** Token expiry in milliseconds since epoch, or null when the token can't be read. */
export function jwtExpiry(token: string | null | undefined): number | null {
  try {
    const part = String(token).split(".")[1];
    const json = typeof atob === "function" ? atob(part.replace(/-/g, "+").replace(/_/g, "/")) : Buffer.from(part, "base64url").toString("utf8");
    const exp = JSON.parse(json).exp;
    return typeof exp === "number" ? exp * 1000 : null;
  } catch { return null; }
}

/** True when the access token will expire within `marginMs` (so refresh before it fails). */
export function needsRefresh(token: string | null | undefined, now: number, marginMs: number): boolean {
  const exp = jwtExpiry(token);
  return exp !== null && exp - now <= marginMs;
}

/** Only in-app paths may be used as a "go back to" target; never another site or the login page. */
export function safeRedirect(p: unknown): string | null {
  if (typeof p !== "string" || !p.startsWith("/") || p.startsWith("//") || p.length > 300) return null;
  if (p === "/login" || p.startsWith("/login/") || p.startsWith("/login?")) return null;
  return /^\/[A-Za-z0-9/_\-?=&.%+]*$/.test(p) ? p : null;
}

/** Only a clear "your session is gone" answer from the server ends the session — not a bad connection or a 500. */
export const isAuthFailure = (e: any) => e?.response?.status === 401 || e?.response?.status === 403;
