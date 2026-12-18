import React, { useState } from "react";
import { StyleSheet, View } from "react-native";
import { actionsFor, minutesSince, statusLabel } from "../shared/menu";
import { STATION_LABEL, stationOf } from "../shared/stations";
import type { Order } from "../shared/types";
import { Button, Empty, Text, money } from "../ui";
import { C } from "../theme";

const TONE: Record<string, [string, string]> = { red: [C.dangerSoft, "#991b1b"], amber: [C.amberSoft, C.amberInk], green: [C.brandSoft, C.brand800], gray: [C.surfaceLow, "#374151"], blue: ["#dbeafe", "#1e40af"] };
const STATUS_TONE: Record<string, string> = { NOT_ATTENDED: "red", ATTENDING: "amber", READY: "green", SERVED: "gray", CANCELLED: "gray" };
const Badge = ({ tone, children }: { tone: string; children: string }) => <View style={[s.badge, { backgroundColor: TONE[tone][0] }]}><Text style={{ fontSize: 11, fontWeight: "600", color: TONE[tone][1] }}>{children}</Text></View>;

/** The open orders of a table: white ticket cards like the website, with Print and the buttons this person may press. Bar tickets say Waiting / Ready to serve; kitchen tickets say Not attended / Being prepared / Ready. */
export function OrderCards({ orders, role, sym, onStatus, onPrint }: { orders: Order[]; role: string; sym: string; onStatus: (o: Order, to: string) => Promise<void>; onPrint: (o: Order) => Promise<void> }) {
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (key: string, f: () => Promise<void>) => { setBusy(key); try { await f(); } finally { setBusy(null); } };
  if (!orders.length) return <Empty text="No orders here" />;
  return (
    <View style={{ gap: 12 }}>
      {orders.map((o) => (
        <View key={o.id} style={s.card}>
          <View style={s.top}>
            <View style={{ flex: 1 }}><Text style={{ fontSize: 14, fontWeight: "700", color: C.ink }}>{o.number} · {o.tableName}</Text><Text style={s.mute}>{minutesSince(o.createdAt)} min ago · by {o.source === "GUEST" ? "the guest (QR code)" : o.waiterName}</Text></View>
            <View style={{ flexDirection: "row", gap: 6 }}>
              {o.source === "GUEST" && <Badge tone="blue">Guest</Badge>}
              {!!o.station && <Badge tone={o.station === "BAR" ? "blue" : "gray"}>{STATION_LABEL[stationOf(o)]}</Badge>}
              <Badge tone={STATUS_TONE[o.status] ?? "gray"}>{statusLabel(o.status, o.station)}</Badge>
            </View>
          </View>
          {!!(o.customerName || o.customerPhone) && <Text style={{ marginTop: 8, fontSize: 14, color: C.ink }}><Text style={{ fontWeight: "600" }}>{o.customerName}</Text>{o.customerPhone ? ` · ${o.customerPhone}` : ""}</Text>}
          <View style={{ marginTop: 8 }}>
            {o.items.map((l, i) => (
              <View key={i} style={s.line}>
                <Text style={{ flex: 1, fontSize: 14, color: C.ink }}><Text style={{ fontWeight: "700" }}>{l.qty}×  </Text>{l.name}{l.note ? `   ${l.note}` : ""}</Text>
                <Text style={{ fontSize: 14, color: C.inkVariant }}>{money(l.qty * l.price, sym)}</Text>
              </View>
            ))}
          </View>
          {!!o.note && <Text style={s.note}>Note: {o.note}</Text>}
          <View style={s.foot}>
            <Text style={{ fontSize: 14, fontWeight: "700", color: C.ink }}>{money(o.total, sym)}</Text>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "flex-end", flex: 1 }}>
              {o.status !== "CANCELLED" && <Button small tone="ghost" title={o.printCount ? "Print again" : "Print"} loading={busy === o.id + "P"} disabled={!!busy} onPress={() => run(o.id + "P", () => onPrint(o))} />}
              {actionsFor(role, o.status, o.station).filter((a) => a.to !== "CANCELLED").map((a) => <Button key={a.to} small tone={a.tone === "primary" ? "primary" : a.tone === "danger" ? "danger" : "soft"} title={a.label} loading={busy === o.id + a.to} disabled={!!busy} onPress={() => run(o.id + a.to, () => onStatus(o, a.to))} />)}
            </View>
          </View>
          {!!o.statusByName && o.status !== "NOT_ATTENDED" && <Text style={{ marginTop: 8, fontSize: 11, color: C.mute }}>{statusLabel(o.status, o.station)} by {o.statusByName}</Text>}
        </View>
      ))}
    </View>
  );
}
const s = StyleSheet.create({
  card: { backgroundColor: "#fff", borderRadius: 16, borderWidth: 1, borderColor: C.line, padding: 16, elevation: 1 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" },
  mute: { color: C.inkVariant, fontSize: 12 }, badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  line: { flexDirection: "row", gap: 12, paddingVertical: 6, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "#f3f4f6" },
  note: { marginTop: 8, borderRadius: 8, backgroundColor: C.amberSoft, color: C.amberInk, paddingHorizontal: 12, paddingVertical: 8, fontSize: 14 },
  foot: { marginTop: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" },
});
