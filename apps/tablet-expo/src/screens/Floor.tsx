import React, { useState } from "react";
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { get, rs } from "../api";
import { usePoll } from "../hooks";
import { friendlyError } from "../shared/errors";
import { minutesSince } from "../shared/menu";
import type { BoardRow } from "../shared/types";
import { Empty, ErrorBox, Spinner, Text } from "../ui";
import { C } from "../theme";

/** The tables: one tile each, the same as the website's Tables page. */
export function Floor({ onPick }: { onPick: (t: BoardRow) => void }) {
  const { width } = useWindowDimensions(); const [rows, setRows] = useState<BoardRow[] | null>(null); const [err, setErr] = useState("");
  const load = async () => { try { const d = await get<{ tables: BoardRow[] }>(rs("/board")); setRows(d.tables); setErr(""); } catch (e) { setErr(friendlyError(e)); } };
  usePoll(load, 8000);
  const zones = rows ? [...new Set(rows.map((r) => r.zone ?? ""))] : [];
  const cols = width >= 1280 ? 6 : width >= 768 ? 4 : width >= 640 ? 3 : 2, gap = 12, tileW = (Math.min(width, 1280) - 32 - gap * (cols - 1)) / cols;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 20, alignSelf: "center", width: "100%", maxWidth: 1280 }}>
        <View style={s.head}>
          <Text style={{ fontSize: 24, fontWeight: "700", color: C.ink }}>Tables</Text>
          <Pressable onPress={load} style={s.refresh}><Text style={{ fontSize: 14, fontWeight: "600", color: "#4b5563" }}>⟳  Refresh</Text></Pressable>
        </View>
        {!!err && <ErrorBox text={err} retry={load} />}
        {!rows && !err ? <Spinner /> : rows && !rows.length ? <Empty text="No tables yet. An admin can add them in the dashboard." /> : (
          <View style={{ gap: 24 }}>
            {zones.map((z) => (
              <View key={z || "all"}>
                {zones.length > 1 && <Text style={s.zone}>{z || "Tables"}</Text>}
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap }}>
                  {rows!.filter((r) => (r.zone ?? "") === z).map((r) => {
                    const open = r.active > 0, wait = minutesSince(r.oldestAt);
                    const readyTone = r.ready > 0, waitTone = r.notAttended > 0;
                    const bg = readyTone ? C.brand50 : waitTone ? C.amberSoft : C.white, bd = readyTone ? C.brand500 : waitTone ? C.gold : open ? C.brand200 : C.line;
                    return (
                      <Pressable key={r.id} onPress={() => onPick(r)} accessibilityLabel={`${r.name}${open ? `, ${r.active} open orders` : ""}`} style={({ pressed }) => [s.tile, { width: tileW, backgroundColor: bg, borderColor: bd, opacity: pressed ? 0.85 : 1 }]}>
                        {open && <View style={[s.badge, { backgroundColor: readyTone ? C.brand : waitTone ? C.danger : C.gold }]}><Text style={{ color: "#fff", fontWeight: "700", fontSize: 14 }}>{readyTone ? r.ready : r.active}</Text></View>}
                        <Text style={{ fontSize: 18, fontWeight: "700", color: C.ink }}>{r.name}</Text>
                        {!!r.seats && <Text style={{ fontSize: 12, color: C.inkVariant }}>{r.seats} seats</Text>}
                        {open && <Text style={{ marginTop: 4, fontSize: 11, fontWeight: "600", color: C.inkVariant }}>{readyTone ? `${r.ready} ready to serve` : `waiting ${wait} min`}</Text>}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>
    </View>
  );
}
const s = StyleSheet.create({
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 },
  refresh: { minHeight: 44, paddingHorizontal: 12, borderRadius: 8, justifyContent: "center" },
  zone: { fontSize: 11, fontWeight: "600", letterSpacing: 0.55, textTransform: "uppercase", color: C.mute, marginBottom: 8 },
  tile: { aspectRatio: 4 / 3, borderRadius: 16, borderWidth: 2, alignItems: "center", justifyContent: "center", padding: 12, elevation: 1 },
  badge: { position: "absolute", right: -8, top: -8, minWidth: 32, height: 32, borderRadius: 16, paddingHorizontal: 8, alignItems: "center", justifyContent: "center", elevation: 3 },
});
