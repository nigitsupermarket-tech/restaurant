"use client";
import { ReactNode, useEffect } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { useAuth } from "@/store/auth";
import { startSessionKeeper } from "@/lib/api";
import { ROLE_LABEL } from "@/lib/menu";
import type { Policy } from "@/lib/types";
import { Spinner } from "./ui";
import { LogoMark } from "./Logo";
import { useMenu } from "@/lib/useMenu";

/** Signed-in gate. `need` = the one right this screen needs (the server checks it again on every call). `bare` = gate only, no header (the admin shell has its own). */
export function Guard({ need, children, bar, back, bare }: { need?: keyof Policy; children: ReactNode; bar?: ReactNode; back?: ReactNode; bare?: boolean }) {
  const { me, ready, boot, logout } = useAuth(); const router = useRouter(); const { site } = useMenu();
  useEffect(() => { boot(); }, [boot]);
  useEffect(() => { if (ready && !me) router.replace(`/login/?redirect=${encodeURIComponent(location.pathname + location.search)}`); }, [ready, me, router]);
  useEffect(() => (me ? startSessionKeeper() : undefined), [me]);
  if (!ready || !me) return <div className="grid min-h-screen place-items-center"><Spinner /></div>;
  if (need && !me.policy[need]) return (
    <div className="grid min-h-screen place-items-center p-6 text-center"><div><p className="text-lg font-semibold">This screen is not part of your role.</p>
      <button onClick={() => router.replace("/home/")} className="mt-3 text-sm font-semibold text-brand-700 underline">Go to my page</button></div></div>
  );
  if (bare) return <>{children}</>; // the screen draws its own sidebar and header (admin)
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="no-print sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-gray-200 bg-white px-4">
        <div className="flex min-w-0 items-center gap-3">{back}<LogoMark site={site} sub={ROLE_LABEL[me.role] ?? me.role} size={30} /></div>
        <div className="flex items-center gap-3">{bar}
          <span className="hidden text-sm text-gray-600 sm:inline">{me.name}</span>
          <button onClick={async () => { await logout(); router.replace("/login/"); }} aria-label="Sign out" className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"><LogOut className="h-5 w-5" /></button>
        </div>
      </header>
      <div className="flex-1">{children}</div>
    </div>
  );
}
