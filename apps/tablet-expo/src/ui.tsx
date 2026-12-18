import React from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text as RNText, TextInput as RNInput, View, type StyleProp, type TextInputProps, type TextProps, type ViewStyle } from "react-native";
import { C } from "./theme";

// Montserrat for everything, Barlow Condensed (menu) for the menu screen: the same two fonts as the website.
const SANS: Record<number, string> = { 400: "Montserrat_400Regular", 500: "Montserrat_500Medium", 600: "Montserrat_600SemiBold", 700: "Montserrat_700Bold" };
const MENU: Record<number, string> = { 400: "BarlowCondensed_500Medium", 500: "BarlowCondensed_500Medium", 600: "BarlowCondensed_600SemiBold", 700: "BarlowCondensed_700Bold" };
const weightOf = (w: unknown) => { const n = w === "bold" ? 700 : Number(w ?? 400) || 400; return n >= 700 ? 700 : n >= 600 ? 600 : n >= 500 ? 500 : 400; };
function fontStyle(style: StyleProp<any>, menu?: boolean, base = 400) {
  const f = (StyleSheet.flatten(style) ?? {}) as any; const w = weightOf(f.fontWeight ?? base);
  return { fontFamily: f.fontFamily ?? (menu ? MENU : SANS)[w], fontWeight: "normal" as const };
}
export function Text({ style, menu, ...p }: TextProps & { menu?: boolean }) { return <RNText {...p} style={[style, fontStyle(style, menu)]} />; }
export function TextInput({ style, ...p }: TextInputProps) { return <RNInput placeholderTextColor="#9ca3af" {...p} style={[style, fontStyle(style, false, 500)]} />; }

type Tone = "primary" | "soft" | "danger" | "dark" | "ghost" | "white" | "glass";
export function Button({ title, onPress, tone = "primary", loading, disabled, style, small }: { title: string; onPress: () => void; tone?: Tone; loading?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>; small?: boolean }) {
  const bg = { primary: C.brand, danger: C.danger, dark: C.ink, soft: C.surfaceLow, ghost: C.white, white: C.white, glass: "rgba(255,255,255,0.15)" }[tone]; const fg = tone === "soft" || tone === "ghost" || tone === "white" ? (tone === "white" ? "#000" : C.ink) : C.white;
  return (
    <Pressable accessibilityRole="button" disabled={disabled || loading} onPress={onPress} style={({ pressed }) => [s.btn, small && s.btnSmall, tone === "ghost" && { borderWidth: 1, borderColor: C.line }, { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.85 : 1 }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[s.btnText, small && { fontSize: 13 }, { color: fg }]}>{title}</Text>}
    </Pressable>
  );
}
export const Spinner = ({ dark }: { dark?: boolean }) => <View style={[s.center, dark && { backgroundColor: C.menuBg }]}><ActivityIndicator size="large" color={C.brand} /></View>;
export function ErrorBox({ text, retry }: { text: string; retry?: () => void }) {
  return <View style={s.err}><Text style={{ color: "#991b1b", flex: 1, fontSize: 14 }}>{text}</Text>{retry && <Button title="Retry" tone="soft" small onPress={retry} />}</View>;
}
export const Empty = ({ text }: { text: string }) => <View style={s.center}><Text style={{ color: C.mute, fontSize: 15, textAlign: "center" }}>{text}</Text></View>;
export function Toast({ text, bad }: { text: string; bad?: boolean }) {
  return <View pointerEvents="none" style={s.toastWrap}><View style={[s.toast, { backgroundColor: bad ? C.danger : C.ink }]}><Text style={{ color: "#fff", fontSize: 14 }}>{text}</Text></View></View>;
}
export const money = (n: number, sym = "₦") => `${sym}${(Math.round(n * 100) / 100).toLocaleString("en-NG", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;

const s = StyleSheet.create({
  btn: { minHeight: 46, borderRadius: 12, paddingHorizontal: 18, alignItems: "center", justifyContent: "center" },
  btnSmall: { minHeight: 40, paddingHorizontal: 14, borderRadius: 12 },
  btnText: { fontSize: 14, fontWeight: "600" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  err: { margin: 12, padding: 12, borderRadius: 12, backgroundColor: C.dangerSoft, flexDirection: "row", alignItems: "center", gap: 12 },
  toastWrap: { position: "absolute", left: 0, right: 0, bottom: 100, alignItems: "center", zIndex: 99 },
  toast: { paddingHorizontal: 18, paddingVertical: 12, borderRadius: 24, maxWidth: "80%" },
});
