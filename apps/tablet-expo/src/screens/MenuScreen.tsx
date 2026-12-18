import React, { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Image, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { CloseIcon, FlagIT, FlagUK, GridIcon, ListIcon, SearchIcon } from "../icons";
import { LogoMark } from "../Logo";
import { blurb, label, price, sectionsOf, visibleItems } from "../shared/menu";
import type { Item, MenuData } from "../shared/types";
import { Text, TextInput } from "../ui";
import { C } from "../theme";

type Lang = "en" | "it"; type View_ = "grid" | "list";
const W = (a: number) => `rgba(255,255,255,${a})`;

/**
 * The menu exactly as on the website: food photo under a dark layer, a glass top bar with section tabs (condensed capitals) and group pills,
 * then the dishes as cards (grid) or rows with a dotted leader to the price. `bottomBar` and `overlay` sit on top of the screen.
 */
export function MenuScreen({ data, qty, onAdd, onChange, bottomBar, overlay, lang, setLang }: { data: MenuData; qty: Record<string, number>; onAdd: (i: Item) => void; onChange: (i: Item, q: number) => void; bottomBar: ReactNode; overlay?: ReactNode; lang: Lang; setLang: (l: Lang) => void }) {
  const { width } = useWindowDimensions(); const sym = data.site.currencySymbol || "₦";
  const [view, setView] = useState<View_>("grid");
  useEffect(() => { AsyncStorage.getItem("rs_view").then((v) => { if (v === "list" || v === "grid") setView(v); }).catch(() => {}); }, []);
  const chooseView = (v: View_) => { setView(v); AsyncStorage.setItem("rs_view", v).catch(() => {}); };
  const sections = useMemo(() => sectionsOf(data.categories), [data.categories]);
  const [secId, setSecId] = useState<string | null>(null); const [grpId, setGrpId] = useState<string | null>(null); const [q, setQ] = useState(""); const [searching, setSearching] = useState(false);
  const active = sections.find((s) => s.section.id === secId) ?? sections[0];
  const items = useMemo(() => visibleItems(data.items, data.categories, { sectionId: active?.section.id, groupId: grpId, q }), [data, active, grpId, q]);
  const blocks = useMemo(() => {
    if (q || grpId || !active || !active.groups.length) return [{ id: "all", title: null as string | null, items }];
    const out: { id: string; title: string | null; items: Item[] }[] = active.groups.map((g) => ({ id: g.id, title: label(g, lang), items: items.filter((i) => i.categoryId === g.id) })).filter((b) => b.items.length);
    const loose = items.filter((i) => i.categoryId === active.section.id); if (loose.length) out.unshift({ id: "loose", title: null, items: loose });
    return out;
  }, [items, active, grpId, q, lang]);
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null); const [showTop, setShowTop] = useState(false); const top = () => scroller.current?.scrollTo({ y: 0, animated: true });
  const cols = width >= 1536 ? 5 : width >= 1280 ? 4 : width >= 768 ? 3 : 2, gap = 12, cardW = (width - 40 - gap * (cols - 1)) / cols;
  const bg = data.site.background && /^https?:\/\//.test(data.site.background) ? data.site.background : null;

  return (
    <View style={{ flex: 1, backgroundColor: C.menuBg, overflow: "hidden" }}>
      {bg ? <Image source={{ uri: bg }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <>
        <View style={{ position: "absolute", left: -140, top: -160, width: 420, height: 420, borderRadius: 210, backgroundColor: "#7c2d12", opacity: 0.45 }} />
        <View style={{ position: "absolute", right: -160, bottom: -160, width: 420, height: 420, borderRadius: 210, backgroundColor: "#14532d", opacity: 0.45 }} />
      </>}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: "rgba(0,0,0,0.88)" }]} />
      <View style={{ flex: 1 }}>
        <View style={s.top}>
          <View style={s.between}>
            <LogoMark site={data.site} light size={34} />
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={s.toggle}>
                {([["grid", GridIcon], ["list", ListIcon]] as const).map(([k, Ico]) => <Pressable key={k} onPress={() => chooseView(k)} accessibilityLabel={k === "grid" ? "Grid of cards" : "List"} style={[s.tbtn, view === k && { backgroundColor: "#fff" }]}><Ico color={view === k ? "#111827" : W(0.7)} /></Pressable>)}
              </View>
              <Pressable onPress={() => { setSearching((v) => !v); if (searching) setQ(""); }} accessibilityLabel="Search" style={s.tbtn}>{searching ? <CloseIcon /> : <SearchIcon color={W(0.8)} />}</Pressable>
              <View style={{ flexDirection: "row", gap: 6 }}>
                {([["en", FlagUK], ["it", FlagIT]] as const).map(([k, Flag]) => <Pressable key={k} onPress={() => { setLang(k); }} accessibilityLabel={k === "en" ? "English" : "Italiano"} hitSlop={6} style={[s.flag, lang === k ? { borderColor: "#fff", borderWidth: 2 } : { opacity: 0.5, borderWidth: 2, borderColor: "transparent" }]}><Flag /></Pressable>)}
              </View>
            </View>
          </View>
          {searching && <TextInput autoFocus value={q} onChangeText={setQ} placeholder={lang === "it" ? "Cerca nel menu…" : "Search the menu…"} placeholderTextColor={W(0.5)} style={s.search} />}
          <View style={s.tabs}>
            {sections.map((x) => { const on = x.section.id === active?.section.id && !q; return (
              <Pressable key={x.section.id} onPress={() => { setSecId(x.section.id); setGrpId(null); setQ(""); setSearching(false); top(); }} style={[s.tab, { borderBottomColor: on ? "#fff" : "transparent" }]}><Text menu style={{ fontSize: 22, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.5, color: on ? "#fff" : W(0.55) }}>{label(x.section, lang)}</Text></Pressable>
            ); })}
          </View>
          {!q && !!active && active.groups.length > 0 && (
            <View style={s.pills}>
              {[{ id: null as string | null, name: lang === "it" ? "Tutti" : "All" }, ...active.groups.map((g) => ({ id: g.id as string | null, name: label(g, lang) }))].map((g) => { const on = grpId === g.id; return (
                <Pressable key={g.id ?? "all"} onPress={() => { setGrpId(g.id); top(); }} style={[s.pill, on ? { backgroundColor: "#fff", borderColor: "#fff" } : { borderColor: W(0.4) }]}><Text menu style={{ fontSize: 15, fontWeight: "600", textTransform: "uppercase", letterSpacing: 0.4, color: on ? "#111827" : W(0.8) }}>{g.name}</Text></Pressable>
              ); })}
            </View>
          )}
        </View>
        <ScrollView ref={scroller} onScroll={(e) => setShowTop(e.nativeEvent.contentOffset.y > 320)} scrollEventThrottle={64} contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 110 }}>
          {!sections.length && <Text style={s.empty}>{lang === "it" ? "Il menu arriverà presto." : "The menu is coming soon."}</Text>}
          {!!sections.length && !items.length && <Text style={s.empty}>{q ? (lang === "it" ? "Nessun risultato." : "Nothing found.") : (lang === "it" ? "Nessun piatto qui." : "No items here yet.")}</Text>}
          {blocks.map((b) => (
            <View key={b.id} style={{ marginBottom: 16 }}>
              {!!b.title && <Text menu style={{ fontSize: 19, fontWeight: "600", textTransform: "uppercase", letterSpacing: 2.8, color: W(0.7), marginTop: 20, marginBottom: 12 }}>{b.title}</Text>}
              {view === "grid"
                ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap }}>{b.items.map((i) => <Card key={i.id} item={i} lang={lang} sym={sym} n={qty[i.id] ?? 0} w={cardW} onAdd={onAdd} onChange={onChange} />)}</View>
                : <View style={{ gap: 24 }}>{b.items.map((i) => <Row key={i.id} item={i} lang={lang} sym={sym} n={qty[i.id] ?? 0} onAdd={onAdd} onChange={onChange} />)}</View>}
            </View>
          ))}
          <Text style={{ textAlign: "center", color: W(0.7), fontSize: 12, paddingVertical: 16 }}>Developed by www.calstins.com</Text>
        </ScrollView>
      </View>
      {showTop && <Pressable onPress={top} accessibilityLabel="Back to top" style={s.up}><Text style={{ fontSize: 20, fontWeight: "700", color: "#111827" }}>↑</Text></Pressable>}
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>{bottomBar}</View>
      {overlay}
    </View>
  );
}

const Info = ({ item, lang, wide }: { item: Item; lang: Lang; wide?: boolean }) => (
  <View style={[s.info, wide && { width: "100%" }]}>
    <Text menu style={{ fontSize: 18, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.4, color: W(0.9) }}>{label(item, lang)}</Text>
    {!!blurb(item, lang) && <Text style={{ marginTop: 4, fontSize: 13, lineHeight: 18, color: W(0.65) }}>{blurb(item, lang)}</Text>}
  </View>
);
const Round = ({ children, onPress, on, size = 44, label: l }: { children: string; onPress: () => void; on?: boolean; size?: number; label: string }) => <Pressable onPress={onPress} accessibilityLabel={l} hitSlop={6} style={({ pressed }) => ({ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", backgroundColor: on ? C.brand : W(0.15), opacity: pressed ? 0.7 : 1 })}><Text style={{ color: "#fff", fontSize: size > 40 ? 24 : 20, fontWeight: "600", lineHeight: size > 40 ? 28 : 24 }}>{children}</Text></Pressable>;

function Row({ item, lang, sym, n, onAdd, onChange }: { item: Item; lang: Lang; sym: string; n: number; onAdd: (i: Item) => void; onChange: (i: Item, q: number) => void }) {
  if (!(item.price > 0)) return <Info item={item} lang={lang} wide />;
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
      <Pressable onPress={() => onAdd(item)} style={({ pressed }) => ({ flex: 1, flexDirection: "row", alignItems: "flex-start", gap: 12, opacity: pressed ? 0.7 : 1 })} accessibilityLabel={`Add ${item.name}`}>
        {!!item.image && <Image source={{ uri: item.image }} style={{ width: 64, height: 64, borderRadius: 8 }} resizeMode="cover" />}
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
            <Text menu style={{ flexShrink: 1, fontSize: 20, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.4, color: "#fff" }}>{label(item, lang)}</Text>
            <View style={{ flex: 1, minWidth: 16, height: 2, overflow: "hidden", marginBottom: 5 }}><View style={{ height: 6, borderWidth: 2, borderStyle: "dotted", borderColor: W(0.35), borderRadius: 0 }} /></View>
            <Text menu style={{ fontSize: 20, fontWeight: "600", color: "#fff" }}>{price(item.price, sym)}</Text>
          </View>
          {!!blurb(item, lang) && <Text style={{ marginTop: 4, fontSize: 13, lineHeight: 18, color: W(0.65) }}>{blurb(item, lang)}</Text>}
          {item.allergens?.length > 0 && <Text style={{ marginTop: 4, fontSize: 11, textTransform: "uppercase", letterSpacing: 1, color: W(0.4) }}>{item.allergens.join(" · ")}</Text>}
        </View>
      </Pressable>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4, alignSelf: "center" }}>
        {n > 0 && <Round size={40} label="Less" onPress={() => onChange(item, n - 1)}>−</Round>}
        {n > 0 && <Text style={{ width: 26, textAlign: "center", fontSize: 16, fontWeight: "700", color: "#fff" }}>{n}</Text>}
        <Round size={40} on label="Add" onPress={() => onAdd(item)}>+</Round>
      </View>
    </View>
  );
}

/** A dish as a card: photo, name, description, price and a big touch-friendly Add / − n +. */
function Card({ item, lang, sym, n, w, onAdd, onChange }: { item: Item; lang: Lang; sym: string; n: number; w: number; onAdd: (i: Item) => void; onChange: (i: Item, q: number) => void }) {
  if (!(item.price > 0)) return <View style={{ width: "100%" }}><Info item={item} lang={lang} wide /></View>;
  return (
    <View style={[s.card, { width: w }, n > 0 && { borderColor: C.brand500, borderWidth: 1.5 }]}>
      <Pressable onPress={() => onAdd(item)} accessibilityLabel={`Add ${item.name}`} style={({ pressed }) => ({ flex: 1, opacity: pressed ? 0.8 : 1 })}>
        <View style={{ width: "100%", aspectRatio: 4 / 3, backgroundColor: W(0.1), alignItems: "center", justifyContent: "center" }}>
          {item.image ? <Image source={{ uri: item.image }} style={StyleSheet.absoluteFill} resizeMode="cover" /> : <Text menu style={{ fontSize: 48, fontWeight: "700", color: W(0.25) }}>{label(item, lang).charAt(0)}</Text>}
          {n > 0 && <View style={s.count}><Text style={{ color: "#fff", fontWeight: "700", fontSize: 14 }}>{n}</Text></View>}
        </View>
        <View style={{ padding: 12, flex: 1 }}>
          <Text menu numberOfLines={2} style={{ fontSize: 17, fontWeight: "700", textTransform: "uppercase", letterSpacing: 0.4, lineHeight: 19, color: "#fff" }}>{label(item, lang)}</Text>
          {!!blurb(item, lang) && <Text numberOfLines={2} style={{ marginTop: 4, fontSize: 12, lineHeight: 16, color: W(0.6) }}>{blurb(item, lang)}</Text>}
          {item.allergens?.length > 0 && <Text numberOfLines={1} style={{ marginTop: 4, fontSize: 10, textTransform: "uppercase", letterSpacing: 1, color: W(0.4) }}>{item.allergens.join(" · ")}</Text>}
          <Text menu style={{ marginTop: "auto", paddingTop: 8, fontSize: 20, fontWeight: "600", color: "#fff" }}>{price(item.price, sym)}</Text>
        </View>
      </Pressable>
      <View style={{ paddingHorizontal: 12, paddingBottom: 12 }}>
        {n > 0 ? (
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Round label="Less" onPress={() => onChange(item, n - 1)}>−</Round><Text style={{ fontSize: 18, fontWeight: "700", color: "#fff" }}>{n}</Text><Round on label="More" onPress={() => onAdd(item)}>+</Round>
          </View>
        ) : (
          <Pressable onPress={() => onAdd(item)} style={({ pressed }) => ({ height: 44, borderRadius: 22, backgroundColor: pressed ? C.brand500 : C.brand, alignItems: "center", justifyContent: "center" })}><Text style={{ color: "#fff", fontWeight: "700", fontSize: 14 }}>+  Add</Text></Pressable>
        )}
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  top: { backgroundColor: W(0.08), borderBottomWidth: 1, borderBottomColor: W(0.15), paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12, elevation: 6 },
  between: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  toggle: { flexDirection: "row", backgroundColor: W(0.1), borderRadius: 24, padding: 2 },
  tbtn: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  flag: { width: 32, height: 24, borderRadius: 4, overflow: "hidden" },
  search: { marginTop: 12, borderWidth: 1, borderColor: W(0.2), backgroundColor: W(0.1), borderRadius: 24, paddingHorizontal: 16, paddingVertical: 8, fontSize: 14, color: "#fff" },
  tabs: { marginTop: 12, flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: 24, rowGap: 8 },
  tab: { borderBottomWidth: 3, paddingBottom: 6 },
  pills: { marginTop: 12, flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },
  pill: { borderWidth: 1, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 5 },
  empty: { textAlign: "center", color: W(0.6), paddingVertical: 60 },
  info: { borderWidth: 1, borderColor: W(0.15), backgroundColor: W(0.05), borderRadius: 8, paddingHorizontal: 16, paddingVertical: 12 },
  card: { borderRadius: 16, borderWidth: 1, borderColor: W(0.15), backgroundColor: W(0.07), overflow: "hidden" },
  count: { position: "absolute", right: 8, top: 8, minWidth: 32, height: 32, borderRadius: 16, paddingHorizontal: 8, backgroundColor: C.brand, alignItems: "center", justifyContent: "center" },
  up: { position: "absolute", right: 20, bottom: 100, width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(255,255,255,0.9)", alignItems: "center", justifyContent: "center", elevation: 6 },
});
