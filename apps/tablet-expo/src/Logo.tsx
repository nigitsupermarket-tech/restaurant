import React from "react";
import { Image, View } from "react-native";
import type { Site } from "./shared/types";
import { Text } from "./ui";

const BLACK = require("../assets/logo-black.png"), WHITE = require("../assets/logo-white.png");
/** The restaurant's logo with its name (the bundled logo unless one was uploaded in Settings). `light` = for dark backgrounds. */
export function LogoMark({ site, sub, light, size = 36 }: { site: Site; sub?: string; light?: boolean; size?: number }) {
  const uri = site.logo && /^https?:\/\//i.test(site.logo) ? { uri: site.logo } : light ? WHITE : BLACK;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
      <Image source={uri} style={{ height: size, width: size * 1.6 }} resizeMode="contain" />
      <View><Text style={{ fontSize: 14, fontWeight: "700", color: light ? "#fff" : "#111827" }}>{site.name}</Text>{!!sub && <Text style={{ fontSize: 11, color: light ? "rgba(255,255,255,0.6)" : "#6b7280" }}>{sub}</Text>}</View>
    </View>
  );
}
