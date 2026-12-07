"use client";
import { Guard } from "@/components/Guard";
import { StationScreen } from "@/components/StationScreen";

/** The bar screen: same as the kitchen's, opening on the bar's tickets. */
export default function Page() { return <Guard need="canKitchen"><StationScreen initial="BAR" /></Guard>; }
