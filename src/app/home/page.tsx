"use client";
import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LayoutGrid, LayoutDashboard, ChefHat, Wine } from "lucide-react";
import { useAuth } from "@/store/auth";
import { landingFor } from "@/lib/menu";
import { Guard } from "@/components/Guard";
import { Card } from "@/components/ui";

function Choose() {
  const { me } = useAuth(); const router = useRouter();
  useEffect(() => { if (me && me.role !== "ADMIN" && me.role !== "MANAGER") router.replace(landingFor(me.role, me.station)); }, [me, router]);
  const tile = (href: string, Icon: typeof LayoutGrid, title: string, sub: string) => (
    <Link href={href} className="group"><Card className="flex h-full flex-col items-center gap-3 p-8 text-center transition group-hover:border-brand-500 group-hover:shadow-md">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-700"><Icon className="h-7 w-7" /></span>
      <span className="text-lg font-bold">{title}</span><span className="text-sm text-ink-variant">{sub}</span></Card></Link>
  );
  return (
    <main className="mx-auto max-w-3xl p-6">
      <h1 className="mb-1 text-2xl font-bold">Hello, {me?.name.split(" ")[0]}</h1><p className="mb-6 text-sm text-ink-variant">Where do you want to work?</p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tile("/floor/", LayoutGrid, "Tables", "See the floor and take orders")}
        {tile("/kitchen/", ChefHat, "Kitchen", "Food orders and slips")}
        {tile("/bar/", Wine, "Bar", "Drink orders and slips")}
        {tile("/admin/", LayoutDashboard, "Dashboard", "Menu, staff, stock and reports")}
      </div>
    </main>
  );
}
export default function Home() { return <Guard><Choose /></Guard>; }
