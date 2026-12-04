"use client";
import { ReactNode } from "react";
import { Guard } from "@/components/Guard";
import { AdminShell } from "@/components/AdminShell";

export default function AdminLayout({ children }: { children: ReactNode }) { return <Guard need="canAdmin" bare><AdminShell>{children}</AdminShell></Guard>; }
