import React, { useEffect, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, Pressable, StyleSheet, View } from "react-native";
import type { Site } from "./shared/types";
import { Chevron } from "./icons";
import { LogoMark } from "./Logo";
import { Text } from "./ui";

/** Same menu as the website: hidden, a small tab at the top centre slides it down (Home, name, Sign out). */
export function TopMenu({ site, role, name, atHome, onHome, onLogout, resetKey }: { site: Site; role: string; name: string; atHome: boolean; onHome: () => void; onLogout: () => void; resetKey: string }) {
  const [open, setOpen] = useState(false); const y = useRef(new Animated.Value(0)).current; const [h, setH] = useState(120);
  useEffect(() => { setOpen(false); }, [resetKey]);
  useEffect(() => { Animated.timing(y, { toValue: open ? 1 : 0, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start(); }, [open, y]);
  const Item = ({ children, onPress, red }: { children: ReactNode; onPress: () => void; red?: boolean }) => <Pressable onPress={onPress} style={({ pressed }) => [s.item, pressed && { backgroundColor: "#e5e7eb" }]}><Text style={{ fontSize: 14, fontWeight: "600", color: red ? "#b91c1c" : "#1f2937" }}>{children}</Text></Pressable>;
  return (
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      {!open && <Pressable onPress={() => setOpen(true)} accessibilityLabel="Open the menu" style={s.tab}><Chevron /></Pressable>}
      <Animated.View pointerEvents={open ? "auto" : "none"} style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.4)", opacity: y }]}><Pressable style={{ flex: 1 }} onPress={() => setOpen(false)} /></Animated.View>
      <Animated.View pointerEvents={open ? "auto" : "none"} onLayout={(e) => setH(e.nativeEvent.layout.height)} style={[s.panel, { transform: [{ translateY: y.interpolate({ inputRange: [0, 1], outputRange: [-(h + 40), 0] }) }] }]}>
        <View style={s.row}>
          <LogoMark site={site} sub={role} size={32} />
          <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", justifyContent: "flex-end", flex: 1 }}>
            {!atHome && <Item onPress={() => { setOpen(false); onHome(); }}>Tables</Item>}
            <Text style={{ color: "#6b7280", fontSize: 14, paddingHorizontal: 8 }}>{name}</Text>
            <Item onPress={onLogout}>Sign out</Item>
          </View>
        </View>
        <Pressable onPress={() => setOpen(false)} accessibilityLabel="Close the menu" style={[s.tab, { top: "100%", backgroundColor: "#111827" }]}><Chevron up /></Pressable>
      </Animated.View>
    </View>
  );
}
const s = StyleSheet.create({
  tab: { position: "absolute", top: 0, alignSelf: "center", left: "50%", marginLeft: -40, width: 80, height: 32, borderBottomLeftRadius: 16, borderBottomRightRadius: 16, backgroundColor: "rgba(0,0,0,0.7)", alignItems: "center", justifyContent: "center", zIndex: 40, elevation: 8 },
  panel: { position: "absolute", top: 0, left: 0, right: 0, backgroundColor: "#fff", borderBottomWidth: 1, borderBottomColor: "#e5e7eb", elevation: 24, zIndex: 50, shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 20 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  item: { minHeight: 44, paddingHorizontal: 14, borderRadius: 12, alignItems: "center", justifyContent: "center" },
});
