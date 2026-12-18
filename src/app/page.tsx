"use client";
import { useState } from "react";
import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Tablet, Smartphone, LogIn } from "lucide-react";
import { useMenu } from "@/lib/useMenu";
import { DeviceFrame, useFramed, type Device } from "@/components/DeviceFrame";
import { MenuScreen } from "@/components/MenuScreen";
import { MenuFooter } from "@/components/MenuFooter";
import { LogoMark } from "@/components/Logo";
import { Spinner, ErrorBox } from "@/components/ui";
import { NATIVE_APP } from "@/lib/appMode";
import { landingFor } from "@/lib/menu";
import { useAuth } from "@/store/auth";

/** The tablet and desktop apps are for staff: no public menu page, straight to sign-in or to the person's own screen. */
function AppEntry() {
  const { me, ready, boot } = useAuth(); const router = useRouter();
  useEffect(() => { boot(); }, [boot]);
  useEffect(() => { if (ready) router.replace(me ? landingFor(me.role, me.station) : "/login/"); }, [ready, me, router]);
  return <div className="grid min-h-screen place-items-center bg-neutral-950"><Spinner /></div>;
}
export default function Root() { return NATIVE_APP ? <AppEntry /> : <Home />; }

function Home() {
  const { data, loading, error, reload, site } = useMenu();
  const framed = useFramed(); const [device, setDevice] = useState<Device>("tablet");
  const screen = data ? <MenuScreen data={data} footer={<MenuFooter site={data.site} />} /> : null;

  if (framed === null || (loading && !data)) return <div className="grid min-h-screen place-items-center bg-neutral-950"><Spinner /></div>;
  if (!data) return <div className="grid min-h-screen place-items-center bg-neutral-950 p-6"><ErrorBox text="The menu could not be loaded." retry={reload} /></div>;
  void error;

  // real phone/tablet (or a small window): the menu fills the screen, no frame
  if (!framed) return <div className="h-[100dvh] bg-black">{screen}</div>;

  return (
    <div className="min-h-screen bg-neutral-100">
      <header className="sticky top-0 z-40 border-b border-gray-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <LogoMark site={site} sub="Menu" />
          <div className="flex items-center gap-4">
            <div className="flex rounded-full bg-gray-100 p-1" role="group" aria-label="Preview device">
              {([["tablet", Tablet, "Tablet"], ["phone", Smartphone, "Smartphone"]] as const).map(([k, Icon, name]) => (
                <button key={k} onClick={() => setDevice(k)} aria-pressed={device === k} className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${device === k ? "bg-white text-gray-900 shadow" : "text-gray-500 hover:text-gray-800"}`}><Icon className="h-4 w-4" />{name}</button>
              ))}
            </div>
            <Link href="/login/" className="flex items-center gap-1.5 text-sm font-semibold text-gray-600 hover:text-brand-700"><LogIn className="h-4 w-4" />Staff login</Link>
          </div>
        </div>
      </header>
      <main className="px-4 py-6"><DeviceFrame kind={device}>{screen}</DeviceFrame></main>
    </div>
  );
}
