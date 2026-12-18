// The Little Sicily logo. Two versions: black for light backgrounds, white for dark ones. A logo uploaded in Settings still wins.
export const LOGO_BLACK = "/brand/logo-black.png";
export const LOGO_WHITE = "/brand/logo-white.png";
export const logoFor = (site: { logo?: string | null }, onDark: boolean): string => (site.logo && /^https?:\/\//i.test(site.logo) ? site.logo : onDark ? LOGO_WHITE : LOGO_BLACK);
