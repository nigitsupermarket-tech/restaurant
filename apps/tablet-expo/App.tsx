import React, { useEffect, useState } from "react";
import { BackHandler, View } from "react-native";
import { useFonts } from "expo-font";
import { Montserrat_400Regular, Montserrat_500Medium, Montserrat_600SemiBold, Montserrat_700Bold } from "@expo-google-fonts/montserrat";
import { BarlowCondensed_500Medium, BarlowCondensed_600SemiBold, BarlowCondensed_700Bold } from "@expo-google-fonts/barlow-condensed";
import { TopMenu } from "./src/TopMenu";
import { useMenu } from "./src/hooks";
import { ROLE_LABEL } from "./src/shared/menu";
import { StatusBar } from "expo-status-bar";
import { useKeepAwake } from "expo-keep-awake";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { AuthProvider, useAuth } from "./src/auth";
import { Login } from "./src/screens/Login";
import { Floor } from "./src/screens/Floor";
import { Table } from "./src/screens/Table";
import { Spinner } from "./src/ui";
import { Text } from "react-native";

// Three screens only: sign-in, the tables, and one table's order screen. A hidden menu (tab at the top centre) holds Tables and Sign out, like the website.
function Router() {
  const { me, ready, logout } = useAuth(); const [tableId, setTableId] = useState<string | null>(null); const { site } = useMenu();
  useEffect(() => { if (!me) setTableId(null); }, [me]);
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => { if (tableId) { setTableId(null); return true; } return false; });
    return () => sub.remove();
  }, [tableId]);
  if (!ready) return <Spinner />;
  if (!me) return <Login />;
  return (
    <SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: "#fff" }}>
      <StatusBar style="dark" />
      {tableId ? <Table key={tableId} tableId={tableId} onBack={() => setTableId(null)} /> : <Floor onPick={(t) => setTableId(t.id)} />}
      <TopMenu site={site} role={ROLE_LABEL[me.role] ?? me.role} name={me.name} atHome={!tableId} onHome={() => setTableId(null)} onLogout={() => void logout()} resetKey={tableId ?? "floor"} />
    </SafeAreaView>
  );
}
export default function App() {
  useKeepAwake(); // a waiter's tablet stays lit while the app is open
  const [fonts] = useFonts({ Montserrat_400Regular, Montserrat_500Medium, Montserrat_600SemiBold, Montserrat_700Bold, BarlowCondensed_500Medium, BarlowCondensed_600SemiBold, BarlowCondensed_700Bold });
  if (!fonts) return <View style={{ flex: 1, backgroundColor: "#111827" }} />;
  return <SafeAreaProvider><AuthProvider><Router /></AuthProvider></SafeAreaProvider>;
}
