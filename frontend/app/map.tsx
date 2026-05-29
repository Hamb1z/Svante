import { useEffect, useState, useCallback } from "react";
import { View, Text, StyleSheet, TouchableOpacity, Image, ScrollView, ActivityIndicator, Platform } from "react-native";
import { MapView, Marker, PROVIDER_DEFAULT } from "@/src/components/Map";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth, apiFetch } from "@/src/contexts/AuthContext";
import { C, R, SP } from "@/src/theme";
import { catLabel, catIcon, CATEGORIES } from "@/src/categories";
import { getCurrentLocation } from "@/src/utils/location";

type Job = {
  id: string; title: string; pay: number; category: string;
  location_name: string; lat: number; lng: number; image_b64?: string;
  is_premium?: boolean; estimated_time?: string;
};

const SWEDEN = { latitude: 62.5, longitude: 16.5, latitudeDelta: 12, longitudeDelta: 12 };

export default function MapScreen() {
  const { token } = useAuth();
  const router = useRouter();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [selected, setSelected] = useState<Job | null>(null);
  const [cat, setCat] = useState("all");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try { setJobs(await apiFetch(token, `/jobs?category=${cat}`)); } catch {}
    setLoading(false);
  }, [token, cat]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  useEffect(() => {
    (async () => {
      const loc = await getCurrentLocation();
      if (loc) {
        setMe(loc);
        apiFetch(token, "/users/me/location", { method: "POST", body: JSON.stringify(loc) }).catch(() => {});
      }
    })();
  }, []);

  return (
    <SafeAreaView style={s.safe} edges={["top"]}>
      <View style={s.header}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={s.iconBtn}><Ionicons name="chevron-back" size={22} color={C.text} /></TouchableOpacity>
        <Text style={s.title}>Karta över Sverige</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipsScroll} contentContainerStyle={s.chipsRow}>
        <TouchableOpacity onPress={() => setCat("all")} style={[s.chip, cat === "all" && s.chipActive]}>
          <Text style={[s.chipText, cat === "all" && s.chipTextActive]}>ALLA</Text>
        </TouchableOpacity>
        {CATEGORIES.map(c => (
          <TouchableOpacity key={c.id} onPress={() => setCat(c.id)} style={[s.chip, cat === c.id && s.chipActive]}>
            <Ionicons name={c.icon as any} size={13} color={cat === c.id ? "#fff" : C.textSub} />
            <Text style={[s.chipText, cat === c.id && s.chipTextActive]}>{c.label.toUpperCase()}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={{ flex: 1 }}>
        {Platform.OS === "web" ? (
          <View style={s.webFallback}>
            <Ionicons name="map-outline" size={64} color={C.textSub} />
            <Text style={s.webText}>Kartan visas i Expo Go-appen på din telefon</Text>
            <Text style={s.webSub}>{jobs.length} jobb tillgängliga · {jobs.filter(j => j.is_premium).length} premium</Text>
          </View>
        ) : loading ? <ActivityIndicator style={{ marginTop: 40 }} color={C.accent} /> : (
          <MapView
            provider={PROVIDER_DEFAULT}
            style={{ flex: 1 }}
            initialRegion={SWEDEN}
            showsUserLocation={!!me}
            showsMyLocationButton={false}
          >
            {jobs.map(j => (
              <Marker
                key={j.id}
                coordinate={{ latitude: j.lat, longitude: j.lng }}
                onPress={() => setSelected(j)}
                pinColor={j.is_premium ? "gold" : C.accent}
              >
                <View style={[s.pin, j.is_premium && s.pinPremium]}>
                  <Text style={[s.pinText, j.is_premium && { color: "#000" }]}>{j.pay.toFixed(0)} kr</Text>
                </View>
              </Marker>
            ))}
          </MapView>
        )}

        {selected ? (
          <View style={s.sheet}>
            <TouchableOpacity onPress={() => router.push(`/job/${selected.id}`)} style={[s.sheetCard, selected.is_premium && s.premium]}>
              {selected.image_b64 ? <Image source={{ uri: selected.image_b64 }} style={s.sheetImg} /> : (
                <View style={[s.sheetImg, { alignItems: "center", justifyContent: "center", backgroundColor: C.bgSoft }]}>
                  <Ionicons name={catIcon(selected.category) as any} size={32} color={C.textSub} />
                </View>
              )}
              <View style={{ flex: 1, padding: SP.md }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                  <Text style={s.cat}>{catLabel(selected.category).toUpperCase()}{selected.is_premium ? " ⚡ PREMIUM" : ""}</Text>
                  <Text style={s.pay}>{selected.pay.toFixed(0)} kr</Text>
                </View>
                <Text style={s.sheetTitle} numberOfLines={1}>{selected.title}</Text>
                <Text style={s.sheetLoc} numberOfLines={1}>📍 {selected.location_name}</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setSelected(null)} style={s.closeBtn}>
              <Ionicons name="close" size={16} color="#fff" />
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: SP.lg, paddingVertical: SP.md, borderBottomWidth: 1, borderColor: C.border },
  iconBtn: { padding: 8, backgroundColor: C.bgSoft, borderRadius: 999 },
  title: { fontSize: 17, fontWeight: "800", color: C.text },
  chipsScroll: { maxHeight: 56 },
  chipsRow: { paddingHorizontal: SP.lg, paddingVertical: SP.sm, gap: SP.sm },
  chip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 12, paddingVertical: 8, borderRadius: R.pill, borderWidth: 1, borderColor: C.border, backgroundColor: C.bg },
  chipActive: { backgroundColor: C.text, borderColor: C.text },
  chipText: { color: C.textSub, fontWeight: "800", fontSize: 11 },
  chipTextActive: { color: "#fff" },
  pin: { backgroundColor: C.accent, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, borderWidth: 2, borderColor: "#fff" },
  pinPremium: { backgroundColor: "#FFD700", borderColor: "#fff" },
  pinText: { color: "#fff", fontWeight: "900", fontSize: 11 },
  sheet: { position: "absolute", left: SP.md, right: SP.md, bottom: SP.lg, flexDirection: "row" },
  sheetCard: { flex: 1, backgroundColor: C.bg, borderRadius: R.lg, flexDirection: "row", overflow: "hidden", borderWidth: 1, borderColor: C.border, elevation: 8, shadowColor: "#000", shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 12 },
  premium: { borderColor: "#FFD700", borderWidth: 2 },
  sheetImg: { width: 90, height: 90 },
  cat: { fontSize: 10, fontWeight: "900", color: C.accent, letterSpacing: 1 },
  pay: { fontSize: 18, fontWeight: "900", color: C.text },
  sheetTitle: { fontSize: 15, fontWeight: "800", color: C.text, marginTop: 2 },
  sheetLoc: { fontSize: 12, color: C.textSub, marginTop: 2 },
  closeBtn: { position: "absolute", top: -6, right: -6, width: 26, height: 26, borderRadius: 13, backgroundColor: C.text, alignItems: "center", justifyContent: "center" },
  webFallback: { flex: 1, alignItems: "center", justifyContent: "center", padding: 40, gap: 12 },
  webText: { fontSize: 16, fontWeight: "700", color: C.text, textAlign: "center" },
  webSub: { fontSize: 13, color: C.textSub, textAlign: "center" },
});
