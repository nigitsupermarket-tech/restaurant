import React, { useCallback, useEffect, useMemo, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Keyboard, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { get, patch, post, rs } from "../api";
import { useAuth } from "../auth";
import { useMenu, usePoll, useToast } from "../hooks";
import { loadPrinters, printOrder, slipOptions } from "../print";
import { friendlyError } from "../shared/errors";
import { addToCart, cartCount, cartTotal, setQty, type CartLine } from "../shared/menu";
import { STATION_LABEL, sentTo, stationOf } from "../shared/stations";
import type { Item, Order } from "../shared/types";
import { Button, Spinner, Text, TextInput, Toast, money } from "../ui";
import { CloseIcon } from "../icons";
import { MenuScreen } from "./MenuScreen";
import { OrderCards } from "./OrderCards";
import { C } from "../theme";

type Sheet = null | "cart" | "open" | "sent";

function SheetBase({ title, onClose, children, wide, bottom }: { title: string; onClose: () => void; children: React.ReactNode; wide: boolean; bottom: number }) {
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Pressable style={[s.backdrop, wide && { justifyContent: "center", alignItems: "center", padding: 32 }]} onPress={onClose}>
          <Pressable onPress={() => {}} style={[s.sheet, wide && s.sheetWide]}>
            <View style={s.sheetHead}><Text style={{ fontSize: 18, fontWeight: "700", color: "#fff", flex: 1 }}>{title}</Text><Pressable onPress={onClose} accessibilityLabel="Close" hitSlop={8} style={{ padding: 8 }}><CloseIcon /></Pressable></View>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 8 + bottom }}>{children}</ScrollView>
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}
export function Table({ tableId, onBack }: { tableId: string; onBack: () => void }) {
  const { me } = useAuth(); const { width } = useWindowDimensions(); const wide = width >= 768;
  const { data, loading, error, reload, site } = useMenu(); const { toast, ok, err } = useToast(); const sym = site.currencySymbol;
  const [table, setTable] = useState<{ id: string; name: string } | null>(null); const [bad, setBad] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]); const [who, setWho] = useState<"guest" | "customer">("guest"); const [customer, setCustomer] = useState(""); const [phone, setPhone] = useState(""); const [note, setNote] = useState("");
  const [sheet, setSheet] = useState<Sheet>(null); const [sending, setSending] = useState(false);
  const [open, setOpen] = useState<Order[]>([]); const [sent, setSent] = useState<Order[]>([]); const [printed, setPrinted] = useState<Record<string, boolean>>({}); const [printing, setPrinting] = useState<string | null>(null);
  const [lang, setLangState] = useState<"en" | "it">("en");
  useEffect(() => { AsyncStorage.getItem("rs_lang").then((v) => { if (v === "it" || v === "en") setLangState(v); }).catch(() => {}); }, []);
  const setLang = (l: "en" | "it") => { setLangState(l); AsyncStorage.setItem("rs_lang", l).catch(() => {}); };
  const insets = useSafeAreaInsets();

  useEffect(() => { (async () => { try { const t = await get<any[]>(rs("/tables")); const f = t.find((x) => x.id === tableId); f ? setTable({ id: f.id, name: f.name }) : setBad("This table was not found."); } catch (e) { setBad(friendlyError(e)); } })(); }, [tableId]);
  const loadOpen = useCallback(async () => { try { setOpen(await get<Order[]>(rs("/orders"), { tableId, active: 1 })); } catch { /* shown on the next refresh */ } }, [tableId]);
  usePoll(loadOpen, 10000);

  const qty = useMemo(() => Object.fromEntries(cart.map((l) => [l.itemId, l.qty])) as Record<string, number>, [cart]);
  const total = cartTotal(cart), count = cartCount(cart);
  const change = (i: Item, q: number) => setCart((c) => { const k = c.findIndex((l) => l.itemId === i.id && !l.note); return k < 0 ? c : setQty(c, k, q); });
  const add = (i: Item) => setCart((c) => addToCart(c, i));

  const send = async () => {
    Keyboard.dismiss(); setSending(true);
    try {
      const made = await post<{ tickets?: Order[] }>(rs("/orders"), { tableId, customerName: who === "guest" ? "Guest" : customer.trim() || "Guest", customerPhone: who === "customer" ? phone.trim() : "", note, items: cart.map((l) => ({ itemId: l.itemId, qty: l.qty, ...(l.note ? { note: l.note } : {}) })) });
      ok(`Sent to the ${sentTo(made.tickets ?? []).toLowerCase()}`);
      setCart([]); setWho("guest"); setCustomer(""); setPhone(""); setNote("");
      if (made.tickets?.length) { setSent(made.tickets); setPrinted({}); setSheet("sent"); } else { setSheet(null); onBack(); }
    } catch (e) { err(friendlyError(e)); } finally { setSending(false); }
  };
  const printOne = async (t: Order) => { setPrinting(t.id); try { await printOrder(t, slipOptions(site), await loadPrinters()); setPrinted((m) => ({ ...m, [t.id]: true })); } catch (e) { err(friendlyError(e)); } finally { setPrinting(null); } };
  const printAll = async () => { const p = await loadPrinters(); for (const t of sent) { if (printed[t.id]) continue; setPrinting(t.id); try { await printOrder(t, slipOptions(site), p); setPrinted((m) => ({ ...m, [t.id]: true })); } catch (e) { err(friendlyError(e)); break; } finally { setPrinting(null); } } };
  const onPrint = async (o: Order) => { try { await printOrder(o, slipOptions(site), await loadPrinters()); await loadOpen(); } catch (e) { err(friendlyError(e)); } };
  const onStatus = async (o: Order, to: string) => { try { await patch(rs(`/orders/${o.id}/status`), { status: to }); } catch (e) { err(friendlyError(e)); } await loadOpen(); };
  const done = () => { setSheet(null); onBack(); };

  if (bad) return <View style={s.center}><Text style={{ marginBottom: 12 }}>{bad}</Text><Button title="Back to tables" onPress={onBack} /></View>;
  if (loading && !data) return <Spinner />;
  if (!data) return <View style={s.center}><Text style={{ marginBottom: 12 }}>The menu could not be loaded.</Text><Button title="Try again" onPress={reload} /></View>;

  const G = "rgba(255,255,255,";
  const input = { borderWidth: 1, borderColor: G + "0.2)", backgroundColor: G + "0.1)", borderRadius: 12, paddingHorizontal: 16, paddingVertical: 10, fontSize: 14, color: "#fff" } as const;
  const bottomBar = (
    <View style={[s.bottom, { paddingBottom: 12 + insets.bottom }]}>
      <Pressable onPress={() => setSheet("open")} style={s.openBtn}><Text style={s.bt}>Open orders</Text>{open.length > 0 && <View style={s.gold}><Text style={{ fontSize: 12, fontWeight: "700", color: "#fff" }}>{open.length}</Text></View>}</Pressable>
      <Pressable disabled={!count} onPress={() => setSheet("cart")} style={[s.sendBtn, !count && { opacity: 0.4 }]}><Text style={s.bt}>{count ? `${count} item${count > 1 ? "s" : ""}` : "Tap a dish to add it"}</Text>{count > 0 && <Text style={s.bt}>{money(total, sym)}</Text>}</Pressable>
    </View>
  );
  const round = (t: string, f: () => void, l: string) => <Pressable onPress={f} accessibilityLabel={l} style={({ pressed }) => [s.round, pressed && { backgroundColor: G + "0.3)" }]}><Text style={{ color: "#fff", fontSize: 22, lineHeight: 26 }}>{t}</Text></Pressable>;

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <View style={s.header}>
        <Pressable onPress={onBack} hitSlop={8} style={{ minHeight: 40, justifyContent: "center", paddingRight: 8 }}><Text style={{ fontSize: 14, fontWeight: "600", color: "#4b5563" }}>←  Tables</Text></Pressable>
        <Text style={{ fontSize: 18, fontWeight: "700", color: C.ink }}>{table?.name ?? "…"}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <MenuScreen data={data} qty={qty} onAdd={add} onChange={change} lang={lang} setLang={setLang} bottomBar={bottomBar} />
        {error && <Text style={{ position: "absolute", top: 4, alignSelf: "center", color: "rgba(255,255,255,0.7)", fontSize: 11 }}>Offline: showing the last saved menu</Text>}
      </View>

      {sheet === "cart" && (
        <SheetBase wide={wide} bottom={insets.bottom} title={`New order · ${table?.name ?? ""}`} onClose={() => setSheet(null)}>
          {!cart.length ? <Text style={{ color: G + "0.6)", textAlign: "center", marginVertical: 24 }}>Tap a dish to add it</Text> : cart.map((l, k) => (
            <View key={l.itemId + k} style={s.cartLine}>
              <View style={s.between}><Text style={{ fontSize: 15, fontWeight: "600", color: "#fff", flex: 1 }}>{l.name}</Text><Text style={{ color: G + "0.7)" }}>{money(l.qty * l.price, sym)}</Text></View>
              <View style={[s.between, { marginTop: 8, justifyContent: "flex-start", gap: 8 }]}>
                {round("−", () => setCart((c) => setQty(c, k, l.qty - 1)), "Less")}
                <Text style={{ width: 28, textAlign: "center", fontWeight: "700", color: "#fff" }}>{l.qty}</Text>
                {round("+", () => setCart((c) => setQty(c, k, l.qty + 1)), "More")}
                <TextInput style={[input, { flex: 1, paddingVertical: 8, fontSize: 12 }]} value={l.note ?? ""} maxLength={200} placeholder="Note for this dish (no onions…)" placeholderTextColor={G + "0.4)"} onChangeText={(v) => setCart((c) => c.map((x, j) => (j === k ? { ...x, note: v || undefined } : x)))} />
              </View>
            </View>
          ))}
          {!!cart.length && (
            <View style={{ marginTop: 16 }}>
              <View style={s.seg}>
                {([["guest", "Guest"], ["customer", "Customer details"]] as const).map(([k, t]) => <Pressable key={k} onPress={() => setWho(k)} style={[s.segBtn, who === k && { backgroundColor: "#fff" }]}><Text style={{ fontWeight: "700", fontSize: 14, color: who === k ? "#000" : G + "0.7)" }}>{t}</Text></Pressable>)}
              </View>
              {who === "customer" ? (
                <View style={{ marginTop: 12, gap: 12 }}>
                  <TextInput style={input} value={customer} onChangeText={setCustomer} maxLength={80} placeholder="Customer name (optional)" placeholderTextColor={G + "0.4)"} />
                  <TextInput style={input} value={phone} onChangeText={setPhone} maxLength={30} keyboardType="phone-pad" placeholder="Phone (optional)" placeholderTextColor={G + "0.4)"} />
                </View>
              ) : <Text style={{ marginTop: 8, fontSize: 12, color: G + "0.5)" }}>The order goes down as a general guest. Pick “Customer details” to add a name or phone.</Text>}
              <TextInput style={[input, { marginTop: 12, minHeight: 64, textAlignVertical: "top" }]} value={note} onChangeText={setNote} maxLength={300} multiline placeholder="Note for the kitchen / bar (whole order)" placeholderTextColor={G + "0.4)"} />
              <View style={[s.between, { marginTop: 16 }]}><Text style={{ fontSize: 18, fontWeight: "700", color: "#fff" }}>{money(total, sym)}</Text><Button title="Send order" onPress={send} loading={sending} disabled={!cart.length} style={{ paddingHorizontal: 24 }} /></View>
            </View>
          )}
        </SheetBase>
      )}
      {sheet === "open" && (
        <SheetBase wide={wide} bottom={insets.bottom} title={`Open orders · ${table?.name ?? ""}`} onClose={() => setSheet(null)}>
          <OrderCards orders={open} role={me?.role ?? ""} sym={sym} onStatus={onStatus} onPrint={onPrint} />
        </SheetBase>
      )}
      {sheet === "sent" && (
        <SheetBase wide={wide} bottom={insets.bottom} title={`Order sent · ${table?.name ?? ""}`} onClose={done}>
          <Text style={{ color: G + "0.7)", fontSize: 14, marginBottom: 12 }}>The order is saved. Print the slip for each station:</Text>
          <View style={{ gap: 8 }}>
            {sent.map((t) => (
              <View key={t.id} style={s.sentRow}>
                <View style={{ flex: 1 }}><Text style={{ fontWeight: "700", color: "#fff", fontSize: 15 }}>{STATION_LABEL[stationOf(t)]} <Text style={{ fontWeight: "400", color: G + "0.6)", fontSize: 12 }}>· {t.number}</Text></Text><Text numberOfLines={1} style={{ color: G + "0.7)", fontSize: 12 }}>{t.items.map((l) => `${l.qty}× ${l.name}`).join(", ")}</Text></View>
                <Button title={printing === t.id ? "Printing…" : printed[t.id] ? "Print again" : "Print"} loading={printing === t.id} disabled={!!printing} onPress={() => printOne(t)} small />
              </View>
            ))}
          </View>
          <View style={[s.between, { marginTop: 16 }]}>
            {sent.length > 1 ? <Button title="Print all" tone="glass" small disabled={!!printing || sent.every((t) => printed[t.id])} onPress={printAll} /> : <View />}
            <Button title="Done" tone="white" onPress={done} style={{ paddingHorizontal: 24 }} />
          </View>
        </SheetBase>
      )}
      {toast && <Toast text={toast.text} bad={toast.bad} />}
    </View>
  );
}
const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }, between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  header: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: "#fff" },
  bottom: { flexDirection: "row", alignItems: "center", gap: 8, padding: 12, backgroundColor: "rgba(0,0,0,0.9)", borderTopWidth: 1, borderTopColor: "rgba(255,255,255,0.15)" },
  openBtn: { height: 48, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.1)" },
  gold: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, backgroundColor: C.gold, alignItems: "center", justifyContent: "center" },
  sendBtn: { flex: 1, height: 48, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, borderRadius: 12, backgroundColor: C.brand },
  bt: { color: "#fff", fontWeight: "700", fontSize: 14 },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.6)", justifyContent: "flex-end" },
  sheet: { maxHeight: "90%", backgroundColor: C.neutral900, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 },
  sheetWide: { width: "100%", maxWidth: 672, maxHeight: "100%", borderRadius: 24, borderWidth: 1, borderColor: "rgba(255,255,255,0.1)", padding: 24, elevation: 24 },
  sheetHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  cartLine: { paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: "rgba(255,255,255,0.1)" },
  round: { width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.15)", alignItems: "center", justifyContent: "center" },
  seg: { flexDirection: "row", backgroundColor: "rgba(255,255,255,0.1)", borderRadius: 12, padding: 4 }, segBtn: { flex: 1, height: 44, borderRadius: 8, alignItems: "center", justifyContent: "center" },
  sentRow: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: "rgba(255,255,255,0.1)", borderRadius: 12, padding: 12 },
});
