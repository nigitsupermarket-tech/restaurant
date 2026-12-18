import React from "react";
import { View } from "react-native";

// Eye icons drawn with plain views, so no extra native package is needed.
const COL = "#6b7280";
const Eyeball = () => (
  <View style={{ width: 24, height: 16, borderRadius: 12, borderWidth: 2, borderColor: COL, alignItems: "center", justifyContent: "center" }}>
    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: COL }} />
  </View>
);
export const Eye = () => <View style={{ width: 26, height: 26, alignItems: "center", justifyContent: "center" }}><Eyeball /></View>;
export const EyeOff = () => (
  <View style={{ width: 26, height: 26, alignItems: "center", justifyContent: "center" }}>
    <Eyeball />
    <View style={{ position: "absolute", width: 30, height: 2.5, backgroundColor: COL, borderRadius: 2, transform: [{ rotate: "-45deg" }] }} />
  </View>
);
