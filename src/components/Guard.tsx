"use client";
import { ReactNode, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/store/auth";
import { startSessionKeeper } from "@/lib/api";
import { ROLE_LABEL, landingFor } from "@/lib/menu";
import { TABLET_BUILD, tabletAllows, tabletPathOk } from "@/lib/appMode";
import type { Policy } from "@/lib/types";
import { Spinner } from "./ui";
import { TopMenu } from "./TopMenu";
import { useMenu } from "@/lib/useMenu";

/** Signed-in gate. `need` = the one right this screen needs (the server checks it again on every call). `bare` = gate only, no header (the admin shell has its own). */
export function Guard({ need, children, bar, back, bare }: { need?: keyof Policy; children: ReactNode; bar?: ReactNode; back?: ReactNode; bare?: boolean }) {
  const { me, ready, boot, logout } = useAuth(); const router = useRouter(); const path = usePathname() ?? ""; const { site } = useMenu();
  useEffect(() => { boot(); }, [boot]);
  useEffect(() => { if (ready && !me) router.replace(`/login/?redirect=${encodeURIComponent(location.pathname + location.search)}`); }, [ready, me, router]);
  useEffect(() => (me ? startSessionKeeper() : undefined), [me]);
  // the tablet app only has the tables: any other screen (dashboard, kitchen, bar) goes back there
  const offLimits = TABLET_BUILD && !!me && !tabletPathOk(path);
  useEffect(() => { if (offLimits) router.replace("/floor/"); }, [offLimits, router]);
  if (!ready || !me || offLimits) return <div className="grid min-h-screen place-items-center"><Spinner /></div>;
  if (TABLET_BUILD && !tabletAllows(me.role)) return (
    <div className="grid min-h-screen place-items-center p-6 text-center"><div><p className="text-lg font-semibold">This tablet is for waiters and admins.</p>
      <button onClick={async () => { await logout(); router.replace("/login/"); }} className="mt-3 text-sm font-semibold text-brand-700 underline">Sign out</button></div></div>
  );
  if (need && !me.policy[need]) return (
    <div className="grid min-h-screen place-items-center p-6 text-center"><div><p className="text-lg font-semibold">This screen is not part of your role.</p>
      <button onClick={() => router.replace(landingFor(me.role, me.station))} className="mt-3 text-sm font-semibold text-brand-700 underline">Go to my page</button></div></div>
  );
  const home = landingFor(me.role, me.station);
  if (bare) return <>{children}</>; // the screen draws its own sidebar and header (admin)
  return (
    <div className="min-h-screen bg-surface">
      <TopMenu site={site} role={ROLE_LABEL[me.role] ?? me.role} name={me.name} home={home} atHome={home.replace(/\/$/, "") === path.replace(/\/$/, "")} bar={bar} back={back} path={path} onLogout={async () => { await logout(); router.replace("/login/"); }} />
      {children}
    </div>
  );
}
