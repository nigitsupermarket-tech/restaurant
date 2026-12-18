import React, { useState } from "react";
import { ImageBackground, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import { API_URL, setApiUrl } from "../api";
import { useAuth } from "../auth";
import { useMenu } from "../hooks";
import { LogoMark } from "../Logo";
import { friendlyError } from "../shared/errors";
import { Button, Text, TextInput } from "../ui";
import { C } from "../theme";
import { Eye, EyeOff } from "./eye";

// Same sign-in as the website: the restaurant photo (or the one picked in Settings) under a dark green gradient, a white card on top.
export function Login() {
  const { login, busy } = useAuth(); const { site } = useMenu();
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [err, setErr] = useState(""); const [show, setShow] = useState(false);
  const [server, setServer] = useState(API_URL); const [editSrv, setEditSrv] = useState(!API_URL);
  const bg = site.background && /^https?:\/\//.test(site.background) ? { uri: site.background } : require("../../assets/login-bg.jpg");
  const submit = async () => {
    setErr(""); if (!API_URL) { setErr("Enter the server address first."); setEditSrv(true); return; }
    try { await login(email.trim(), password); }
    catch (e: any) { setErr(e?.response?.status === 404 ? `Server not found (404) at ${API_URL}. Tap "Server" below and check the address.` : friendlyError(e)); }
  };
  return (
    <ImageBackground source={bg} resizeMode="cover" style={{ flex: 1, backgroundColor: "#111827" }}>
      <StatusBar style="light" />
      <LinearGradient colors={["rgba(17,24,39,0.7)", "rgba(17,24,39,0.5)", "rgba(22,101,52,0.6)"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={s.wrap} keyboardShouldPersistTaps="handled">
          <View style={s.card}>
            <View style={{ alignItems: "center", marginBottom: 24 }}>
              <LogoMark site={site} size={64} />
              <Text style={s.sub}>STAFF</Text>
              <Text style={s.hint}>Sign in to take orders, run the kitchen or manage the restaurant</Text>
            </View>
            <Text style={s.label}>Email address</Text>
            <TextInput style={s.input} value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="username" placeholder="you@company.com" />
            <Text style={[s.label, { marginTop: 16 }]}>Password</Text>
            <View>
              <TextInput style={[s.input, { paddingRight: 52 }]} value={password} onChangeText={setPassword} secureTextEntry={!show} autoCapitalize="none" autoCorrect={false} textContentType="password" placeholder="••••••••" onSubmitEditing={submit} />
              <Pressable onPress={() => setShow((v) => !v)} hitSlop={8} accessibilityRole="button" accessibilityLabel={show ? "Hide password" : "Show password"} style={s.eye}>{show ? <EyeOff /> : <Eye />}</Pressable>
            </View>
            {!!err && <Text style={s.err} accessibilityRole="alert">{err}</Text>}
            <Button title="Sign in" onPress={submit} loading={busy} disabled={!email || !password} style={{ marginTop: 18, minHeight: 48 }} />
          </View>
          <Pressable onPress={() => setEditSrv((v) => !v)} style={{ marginTop: 14, padding: 6 }}><Text style={{ color: "rgba(255,255,255,0.8)", fontSize: 12 }}>Server{API_URL ? `: ${API_URL.replace(/^https?:\/\//, "")}` : " (not set)"}</Text></Pressable>
          {editSrv && (
            <View style={[s.card, { marginTop: 8, padding: 16 }]}>
              <TextInput style={s.input} value={server} onChangeText={setServer} autoCapitalize="none" autoCorrect={false} keyboardType="url" placeholder="https://your-backend.vercel.app/api/v1" />
              <Button title="Save server" onPress={() => { setServer(setApiUrl(server)); setEditSrv(false); setErr(""); }} disabled={!server.trim()} style={{ marginTop: 10 }} />
            </View>
          )}
          <Text style={s.credit}>Developed by <Text style={{ fontWeight: "600", textDecorationLine: "underline", color: "#fff", fontSize: 12 }}>www.calstins.com</Text></Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </ImageBackground>
  );
}
const s = StyleSheet.create({
  wrap: { flexGrow: 1, alignItems: "center", justifyContent: "center", padding: 16 },
  card: { width: "100%", maxWidth: 448, backgroundColor: "rgba(255,255,255,0.95)", borderRadius: 16, borderWidth: 1, borderColor: "#f3f4f6", padding: 32, elevation: 6 },
  sub: { marginTop: 10, fontSize: 14, fontWeight: "600", letterSpacing: 3, color: C.mute },
  hint: { marginTop: 4, fontSize: 14, color: C.mute, textAlign: "center" },
  label: { fontSize: 14, fontWeight: "500", color: "#374151", marginBottom: 6 },
  input: { borderWidth: 1, borderColor: C.line, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 12, fontSize: 14, color: C.ink, backgroundColor: "#fff" },
  eye: { position: "absolute", right: 0, top: 0, bottom: 0, width: 48, alignItems: "center", justifyContent: "center" },
  err: { marginTop: 14, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 12, backgroundColor: "#fef2f2", color: "#b91c1c", fontSize: 14 },
  credit: { color: "rgba(255,255,255,0.8)", marginTop: 18, fontSize: 12 },
});
