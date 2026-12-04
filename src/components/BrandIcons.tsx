"use client";
import { useMenu } from "@/lib/useMenu";
import { useBrandIcons } from "@/lib/useBrandIcons";
/** Mounted once in the root layout: keeps the tab icon in step with the brand settings. Renders nothing. */
export function BrandIcons() { const { site } = useMenu(); useBrandIcons(site.logo); return null; }
