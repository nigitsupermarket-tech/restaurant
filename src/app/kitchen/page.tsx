"use client";
import { Guard } from "@/components/Guard";
import { StationScreen } from "@/components/StationScreen";

export default function Page() { return <Guard need="canKitchen"><StationScreen initial="KITCHEN" /></Guard>; }
