import { Star, Globe } from "lucide-react";
import type { Site } from "@/lib/types";
import { LogoMark } from "./Logo";

const TikTok = () => <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden><path d="M16.5 3a5.5 5.5 0 0 0 4.5 4.9v3.1a8.6 8.6 0 0 1-4.5-1.4v6.6a6.2 6.2 0 1 1-6.2-6.2c.3 0 .6 0 .9.1v3.2a3.1 3.1 0 1 0 2.2 3v-12h3.1z" /></svg>;
const Instagram = ({ className }: { className?: string }) => <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" /></svg>;
const Facebook = ({ className }: { className?: string }) => <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden><path d="M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.2-.1-2.3-.1-2.3 0-3.8 1.4-3.8 3.9v2.3H7.9v3h2.6V21z" /></svg>;
const social = (href: string | null, label: string, icon: React.ReactNode) => href ? <a key={label} href={href} target="_blank" rel="noopener noreferrer" aria-label={label} className="flex h-10 w-10 items-center justify-center rounded-full border border-white/30 text-white/85 transition hover:bg-white/10 hover:text-white">{icon}</a> : null;
const host = (u: string | null) => { try { return u ? new URL(u).host : null; } catch { return null; } };

/** Footer of the public menu: review button, social links, logo, address, allergens/privacy and the staff door. */
export function MenuFooter({ site }: { site: Site }) {
  const links = [social(site.tiktokUrl, "TikTok", <TikTok />), social(site.instagramUrl, "Instagram", <Instagram className="h-5 w-5" />), social(site.facebookUrl, "Facebook", <Facebook className="h-5 w-5" />), social(site.websiteUrl, "Website", <Globe className="h-5 w-5" />)].filter(Boolean);
  return (
    <footer className="mt-10 border-t border-white/15 pt-8 text-center">
      {site.googleReviewUrl && <a href={site.googleReviewUrl} target="_blank" rel="noopener noreferrer" className="mb-6 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-gray-900 transition hover:bg-white/90"><Star className="h-4 w-4 fill-gold-400 text-gold-400" />Review us on Google</a>}
      {links.length > 0 && <div className="mb-6 flex justify-center gap-3">{links}</div>}
      <div className="flex justify-center"><LogoMark site={site} light size={40} /></div>
      {site.tagline && <p className="mt-2 text-xs text-white/55">{site.tagline}</p>}
      {host(site.websiteUrl) && <p className="mt-1 text-xs text-white/55">{host(site.websiteUrl)}</p>}
      <p className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs text-white/60">
        {site.allergensUrl && <a href={site.allergensUrl} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:text-white hover:underline">Allergens</a>}
        {site.privacyUrl && <a href={site.privacyUrl} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:text-white hover:underline">Privacy policy</a>}
        <a href="/login/" className="underline-offset-2 hover:text-white hover:underline">Admin / staff login</a>
      </p>
    </footer>
  );
}
