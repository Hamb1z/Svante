import { useEffect, useState, useCallback } from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, RefreshControl, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth, apiFetch } from "@/src/contexts/AuthContext";
import { C, R, SP } from "@/src/theme";

const CATEGORIES = ["all", "delivery", "cleaning", "moving", "tech", "tutoring", "general"];

type Job = {
  id: string; title: string; description: string; pay: number; category: string;
  location_name: string; lat: number; lng: number; status: string;
  poster_id: string; poster_name: string;
};

export default function Explore() {
  const { token } = useAuth();
  const router = useRouter();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [view, setView] = useState<"list" | "map">("list");
  const [cat, setCat] = useState("all");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const j = await apiFetch(token, `/jobs?category=${cat}`);
      setJobs(j);
    } catch {}
    setLoading(false); setRefreshing(false);
  }, [token, cat]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <View>
          <Text style={s.brand}>GIGLINK</Text>
          <Text style={s.h1}>Find work near you</Text>
        </View>
        <View style={s.toggle}>
          <TouchableOpacity testID="view-list" onPress={() => setView("list")} style={[s.tgBtn, view === "list" && s.tgActive]}>
            <Ionicons name="list" size={18} color={view === "list" ? "#fff" : C.text} />
          </TouchableOpacity>
          <TouchableOpacity testID="view-map" onPress={() => setView("map")} style={[s.tgBtn, view === "map" && s.tgActive]}>
            <Ionicons name="map" size={18} color={view === "map" ? "#fff" : C.text} />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipsRow}>
        {CATEGORIES.map(c => (
          <TouchableOpacity key={c} testID={`cat-${c}`} onPress={() => setCat(c)} style={[s.chip, cat === c && s.chipActive]}>
            <Text style={[s.chipText, cat === c && s.chipTextActive]}>{c.toUpperCase()}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={C.accent} />
      ) : view === "list" ? (
        <ScrollView contentContainerStyle={{ padding: SP.lg, paddingBottom: 100 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
          {jobs.length === 0 ? (
            <Text style={s.empty}>No jobs available. Be the first to post!</Text>
          ) : jobs.map(j => (
            <TouchableOpacity key={j.id} testID={`job-card-${j.id}`} style={s.card} onPress={() => router.push(`/job/${j.id}`)}>
              <View style={s.cardTop}>
                <Text style={s.cardCat}>{j.category.toUpperCase()}</Text>
                <Text style={s.cardPay}>${j.pay.toFixed(0)}</Text>
              </View>
              <Text style={s.cardTitle} numberOfLines={2}>{j.title}</Text>
              <Text style={s.cardDesc} numberOfLines={2}>{j.description}</Text>
              <View style={s.cardBottom}>
                <Ionicons name="location-outline" size={14} color={C.textSub} />
                <Text style={s.cardLoc} numberOfLines={1}>{j.location_name}</Text>
                <View style={{ flex: 1 }} />
                <Text style={s.cardPoster}>by {j.poster_name}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      ) : (
        <MapView jobs={jobs} onPress={(id) => router.push(`/job/${id}`)} />
      )}
    </SafeAreaView>
  );
}

function MapView({ jobs, onPress }: { jobs: Job[]; onPress: (id: string) => void }) {
  // Simulated map view: visual grid with markers positioned by lat/lng
  const minLat = Math.min(...jobs.map(j => j.lat), 0);
  const maxLat = Math.max(...jobs.map(j => j.lat), 0);
  const minLng = Math.min(...jobs.map(j => j.lng), 0);
  const maxLng = Math.max(...jobs.map(j => j.lng), 0);
  const latR = maxLat - minLat || 1; const lngR = maxLng - minLng || 1;

  return (
    <View style={s.mapWrap}>
      <View style={s.mapBg}>
        {/* grid */}
        {Array.from({ length: 8 }).map((_, i) => (
          <View key={`h${i}`} style={[s.gridLine, { top: `${i * 12.5}%`, height: 1, width: "100%" }]} />
        ))}
        {Array.from({ length: 6 }).map((_, i) => (
          <View key={`v${i}`} style={[s.gridLine, { left: `${i * 20}%`, width: 1, height: "100%" }]} />
        ))}
        {jobs.map(j => {
          const top = 80 - ((j.lat - minLat) / latR) * 70;
          const left = 10 + ((j.lng - minLng) / lngR) * 80;
          return (
            <TouchableOpacity key={j.id} testID={`map-pin-${j.id}`}
              style={[s.pin, { top: `${top}%`, left: `${left}%` }]} onPress={() => onPress(j.id)}>
              <Text style={s.pinText}>${j.pay.toFixed(0)}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <View style={s.mapSheet}>
        <Text style={s.sheetTitle}>{jobs.length} jobs in this area</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: SP.md, paddingVertical: SP.sm }}>
          {jobs.map(j => (
            <TouchableOpacity key={j.id} style={s.miniCard} onPress={() => onPress(j.id)}>
              <Text style={s.miniPay}>${j.pay.toFixed(0)}</Text>
              <Text style={s.miniTitle} numberOfLines={2}>{j.title}</Text>
              <Text style={s.miniLoc} numberOfLines={1}>{j.location_name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", paddingHorizontal: SP.lg, paddingTop: SP.md, paddingBottom: SP.md },
  brand: { fontSize: 11, fontWeight: "900", color: C.accent, letterSpacing: 2 },
  h1: { fontSize: 26, fontWeight: "900", color: C.text, letterSpacing: -0.5, marginTop: 2 },
  toggle: { flexDirection: "row", backgroundColor: C.bgSoft, borderRadius: R.pill, padding: 4 },
  tgBtn: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: R.pill },
  tgActive: { backgroundColor: C.text },
  chipsRow: { paddingHorizontal: SP.lg, paddingBottom: SP.md, gap: SP.sm },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: R.pill, borderWidth: 1, borderColor: C.border, backgroundColor: C.bg },
  chipActive: { backgroundColor: C.text, borderColor: C.text },
  chipText: { color: C.textSub, fontWeight: "800", fontSize: 11 },
  chipTextActive: { color: "#fff" },
  card: { backgroundColor: C.bg, padding: SP.lg, borderRadius: R.xl, borderWidth: 1, borderColor: C.border, marginBottom: SP.md, gap: SP.sm },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cardCat: { fontSize: 10, fontWeight: "900", color: C.accent, letterSpacing: 1.5 },
  cardPay: { fontSize: 22, fontWeight: "900", color: C.text },
  cardTitle: { fontSize: 18, fontWeight: "800", color: C.text },
  cardDesc: { fontSize: 14, color: C.textSub },
  cardBottom: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 4 },
  cardLoc: { fontSize: 12, color: C.textSub, maxWidth: 150 },
  cardPoster: { fontSize: 12, color: C.textSub, fontWeight: "600" },
  empty: { textAlign: "center", color: C.textSub, marginTop: 60, fontSize: 16 },
  mapWrap: { flex: 1 },
  mapBg: { flex: 1, backgroundColor: "#EEF2F7", position: "relative", overflow: "hidden" },
  gridLine: { position: "absolute", backgroundColor: "rgba(0,85,255,0.08)" },
  pin: { position: "absolute", backgroundColor: C.accent, paddingHorizontal: 10, paddingVertical: 6, borderRadius: R.pill, borderWidth: 2, borderColor: "#fff", transform: [{ translateX: -20 }, { translateY: -16 }] },
  pinText: { color: "#fff", fontWeight: "900", fontSize: 12 },
  mapSheet: { backgroundColor: C.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: SP.lg, borderTopWidth: 1, borderColor: C.border, paddingBottom: SP.lg },
  sheetTitle: { fontSize: 14, fontWeight: "900", color: C.text, letterSpacing: 0.5 },
  miniCard: { backgroundColor: C.bgSoft, padding: SP.md, borderRadius: R.lg, width: 180, gap: 4 },
  miniPay: { fontSize: 20, fontWeight: "900", color: C.accent },
  miniTitle: { fontSize: 13, fontWeight: "700", color: C.text },
  miniLoc: { fontSize: 11, color: C.textSub },
});
