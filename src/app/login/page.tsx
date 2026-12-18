"use client";
import { Credit } from "@/components/Credit";
import { FormEvent, Suspense, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { useAuth } from "@/store/auth";
import { friendlyError } from "@/lib/errors";
import { safeRedirect } from "@/lib/session";
import { landingFor } from "@/lib/menu";
import { useMenu } from "@/lib/useMenu";
import { LogoText } from "@/components/Logo";
import { NATIVE_APP, TABLET_BUILD, tabletAllows } from "@/lib/appMode";

const field = "w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 placeholder-gray-400 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-100";

function Form() {
  const { login, logout, loading } = useAuth(); const router = useRouter(); const q = useSearchParams(); const { site } = useMenu();
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [show, setShow] = useState(false); const [err, setErr] = useState("");
  const submit = async (e: FormEvent) => {
    e.preventDefault(); setErr("");
    try {
      const me = await login(email.trim(), password);
      if (TABLET_BUILD && !tabletAllows(me.role)) { await logout(); setErr("This tablet app is for waiters and admins. Please use the kitchen or bar screen on the web app."); return; }
      router.replace(safeRedirect(q.get("redirect")) ?? landingFor(me.role, me.station));
    }
    catch (x) { setErr(friendlyError(x)); }
  };
  return (
    <div className="w-full max-w-md rounded-2xl border border-gray-100 bg-white/95 p-8 shadow-card backdrop-blur">
      <div className="mb-6 text-center"><LogoText site={site} /><p className="mt-2 text-sm font-semibold uppercase tracking-widest text-gray-500">Staff</p><p className="mt-1 text-sm text-gray-500">Sign in to take orders, run the kitchen or manage the restaurant</p></div>
      <form onSubmit={submit} className="space-y-4">
        <div><label htmlFor="email" className="mb-1.5 block text-sm font-medium text-gray-700">Email address</label>
          <input id="email" type="email" autoComplete="username" required placeholder="you@company.com" className={field} value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div><label htmlFor="password" className="mb-1.5 block text-sm font-medium text-gray-700">Password</label>
          <div className="relative"><input id="password" type={show ? "text" : "password"} autoComplete="current-password" required placeholder="••••••••" className={`${field} pr-11`} value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">{show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}</button></div></div>
        {err && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{err}</p>}
        <button type="submit" disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 py-3 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60">{loading && <Loader2 className="h-4 w-4 animate-spin" />}Sign in</button>
        {!NATIVE_APP && <a href="/" className="block text-center text-sm text-gray-500 hover:text-gray-800">← Back to the menu</a>}
      </form>
    </div>
  );
}
export default function Login() {
  const { site } = useMenu(); // the background picked in Settings, else the built-in restaurant photo mosaic
  const bg = site.background && /^https?:\/\//.test(site.background) ? site.background : "/login-bg.jpg";
  return (
    <div className="relative flex min-h-screen items-center justify-center bg-gray-900 bg-cover bg-center p-4" style={{ backgroundImage: `url(${bg})` }}>
      <div className="absolute inset-0 bg-gradient-to-br from-gray-900/70 via-gray-900/50 to-brand-800/60" />
      <div className="relative z-10 flex w-full justify-center"><div className="flex w-full flex-col items-center"><Suspense><Form /></Suspense><Credit className="text-white" /></div></div>
    </div>
  );
}
