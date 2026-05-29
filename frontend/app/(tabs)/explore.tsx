import { useState, useCallback } from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, RefreshControl, ActivityIndicator, Image } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth, apiFetch } from "@/src/contexts/AuthContext";
import { C, R, SP } from "@/src/theme";
import { CATEGORIES, catLabel } from "@/src/categories";
import { loadFilters, DEFAULT_FILTERS, type Filters } from "@/src/filters";

type Job = {
  id: string; title: string; description: string; pay: number; category: string;
  location_name: string; lat: number; lng: number; estimated_time: string; image_b64?: string;
  is_premium?: boolean; status: string; poster_id: string; poster_name: string;
};

export default function Explore() {
  const { token } = useAuth();
  const router = useRouter();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [view, setView] = useState<"list" | "map">("list");
  const [activeFilters, setActiveFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const f = await loadFilters();
    setActiveFilters(f);
    try {
      const j: Job[] = await apiFetch(token, `/jobs?category=${f.category}`);
      // Apply client-side filters
      let filtered = j.filter(job => job.pay >= f.minPay);
      if (f.location) filtered = filtered.filter(job => job.location_name.toLowerCase().includes(f.location.toLowerCase()));
      if (f.premiumOnly) filtered = filtered.filter(job => job.is_premium);
      // Sort
      if (f.sort === "price_desc") filtered.sort((a, b) => b.pay - a.pay);
      else if (f.sort === "price_asc") filtered.sort((a, b) => a.pay - b.pay);
      // newest is default backend sort
      setJobs(filtered);
    } catch {}
    setLoading(false); setRefreshing(false);
  }, [token]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <View>
          <Text style={s.brand}>SERVORA</Text>
          <Text style={s.h1}>Hitta jobb nära dig</Text>
        </View>
        <TouchableOpacity testID="open-sweden-map" onPress={() => router.push("/map")} style={s.mapBtn}>
          <Ionicons name="map" size={18} color="#fff" />
          <Text style={s.mapBtnText}>SVERIGE</Text>
        </TouchableOpacity>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipsRow}>
        <TouchableOpacity testID="open-filter" onPress={() => router.push("/filter")} style={s.filterBtn}>
          <Ionicons name="options" size={16} color="#fff" />
          <Text style={s.filterBtnText}>FILTRERA</Text>
          {(activeFilters.minPay > 0 || activeFilters.category !== "all" || activeFilters.location || activeFilters.premiumOnly) ? <View style={s.dot} /> : null}
        </TouchableOpacity>
        {activeFilters.category !== "all" ? (
          <View style={[s.chip, s.chipActive]}><Text style={[s.chipText, s.chipTextActive]}>{catLabel(activeFilters.category).toUpperCase()}</Text></View>
        ) : null}
        {activeFilters.minPay > 0 ? (
          <View style={[s.chip, s.chipActive]}><Text style={[s.chipText, s.chipTextActive]}>≥ {activeFilters.minPay} KR</Text></View>
        ) : null}
        {activeFilters.location ? (
          <View style={[s.chip, s.chipActive]}><Text style={[s.chipText, s.chipTextActive]}>📍 {activeFilters.location.toUpperCase()}</Text></View>
        ) : null}
        {activeFilters.premiumOnly ? (
          <View style={[s.chip, { backgroundColor: "#FFD700", borderColor: "#FFD700" }]}><Text style={[s.chipText, { color: "#000" }]}>⚡ PREMIUM</Text></View>
        ) : null}
        <View style={[s.chip, { borderStyle: "dashed" }]}>
          <Text style={s.chipText}>{activeFilters.sort === "newest" ? "NYASTE" : activeFilters.sort === "price_desc" ? "HÖGSTA PRIS" : "LÄGSTA PRIS"}</Text>
        </View>
      </ScrollView>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 40 }} color={C.accent} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: SP.lg, paddingBottom: 100 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}>
          {jobs.length === 0 ? (
            <View style={{ alignItems: "center", marginTop: 60 }}>
              <Ionicons name="search-outline" size={48} color={C.textSub} />
              <Text style={s.empty}>Inga jobb just nu</Text>
              <Text style={s.emptySub}>Bli först att lägga upp ett uppdrag!</Text>
            </View>
          ) : [...jobs].sort((a, b) => Number(b.is_premium) - Number(a.is_premium)).map(j => (
            <TouchableOpacity key={j.id} testID={`job-card-${j.id}`} style={[s.card, j.is_premium && s.cardPremium]} onPress={() => router.push(`/job/${j.id}`)}>
              {j.is_premium ? <View style={s.premiumBanner}><Ionicons name="flash" size={12} color="#000" /><Text style={s.premiumText}>BRÅDSKANDE · PREMIUM</Text></View> : null}
              {j.image_b64 ? <Image source={{ uri: j.image_b64 }} style={s.cardImg} /> : null}
              <View style={s.cardBody}>
                <View style={s.cardTop}>
                  <Text style={s.cardCat}>{catLabel(j.category).toUpperCase()}</Text>
                  <Text style={s.cardPay}>{j.pay.toFixed(0)} kr</Text>
                </View>
                <Text style={s.cardTitle} numberOfLines={2}>{j.title}</Text>
                <Text style={s.cardDesc} numberOfLines={2}>{j.description}</Text>
                <View style={s.cardMeta}>
                  <View style={s.metaItem}><Ionicons name="location-outline" size={13} color={C.textSub} /><Text style={s.metaText} numberOfLines={1}>{j.location_name}</Text></View>
                  {j.estimated_time ? <View style={s.metaItem}><Ionicons name="time-outline" size={13} color={C.textSub} /><Text style={s.metaText}>{j.estimated_time}</Text></View> : null}
                </View>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function MapView({ jobs, onPress }: { jobs: Job[]; onPress: (id: string) => void }) {
  // Sverige-karta: lat 55-69, lng 11-24
  const SE_LAT_MIN = 55.0, SE_LAT_MAX = 69.0, SE_LNG_MIN = 11.0, SE_LNG_MAX = 24.0;
  return (
    <View style={s.mapWrap}>
      <View style={s.mapBg}>
        <Text style={s.mapHint}>SVERIGE</Text>
        {Array.from({ length: 8 }).map((_, i) => (
          <View key={`h${i}`} style={[s.gridLine, { top: `${i * 12.5}%`, height: 1, width: "100%" }]} />
        ))}
        {Array.from({ length: 6 }).map((_, i) => (
          <View key={`v${i}`} style={[s.gridLine, { left: `${i * 20}%`, width: 1, height: "100%" }]} />
        ))}
        {jobs.map(j => {
          const lat = Math.max(SE_LAT_MIN, Math.min(SE_LAT_MAX, j.lat));
          const lng = Math.max(SE_LNG_MIN, Math.min(SE_LNG_MAX, j.lng));
          const top = 100 - ((lat - SE_LAT_MIN) / (SE_LAT_MAX - SE_LAT_MIN)) * 92;
          const left = ((lng - SE_LNG_MIN) / (SE_LNG_MAX - SE_LNG_MIN)) * 90 + 5;
          return (
            <TouchableOpacity key={j.id} testID={`map-pin-${j.id}`}
              style={[s.pin, { top: `${top}%`, left: `${left}%` }]} onPress={() => onPress(j.id)}>
              <Text style={s.pinText}>{j.pay.toFixed(0)} kr</Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <View style={s.mapSheet}>
        <Text style={s.sheetTitle}>{jobs.length} jobb i Sverige</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: SP.md, paddingVertical: SP.sm }}>
          {jobs.map(j => (
            <TouchableOpacity key={j.id} style={s.miniCard} onPress={() => onPress(j.id)}>
              <Text style={s.miniPay}>{j.pay.toFixed(0)} kr</Text>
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
  brand: { fontSize: 10, fontWeight: "900", color: C.accent, letterSpacing: 2 },
  h1: { fontSize: 24, fontWeight: "900", color: C.text, letterSpacing: -0.5, marginTop: 2 },
  mapBtn: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: C.text, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 999 },
  mapBtnText: { color: "#fff", fontWeight: "900", fontSize: 11, letterSpacing: 1 },
  chipsRow: { paddingHorizontal: SP.lg, paddingBottom: SP.md, gap: SP.sm },
  chip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 12, paddingVertical: 8, borderRadius: R.pill, borderWidth: 1, borderColor: C.border, backgroundColor: C.bg },
  chipActive: { backgroundColor: C.text, borderColor: C.text },
  chipText: { color: C.textSub, fontWeight: "800", fontSize: 11 },
  chipTextActive: { color: "#fff" },
  card: { backgroundColor: C.bg, borderRadius: R.xl, borderWidth: 1, borderColor: C.border, marginBottom: SP.md, overflow: "hidden" },
  cardPremium: { borderColor: "#FFD700", borderWidth: 2 },
  premiumBanner: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: "#FFD700", paddingHorizontal: 12, paddingVertical: 6 },
  premiumText: { fontWeight: "900", fontSize: 11, color: "#000", letterSpacing: 1 },
  cardImg: { width: "100%", height: 160, backgroundColor: C.bgSoft },
  cardBody: { padding: SP.lg, gap: SP.sm },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  cardCat: { fontSize: 10, fontWeight: "900", color: C.accent, letterSpacing: 1.5 },
  cardPay: { fontSize: 22, fontWeight: "900", color: C.text },
  cardTitle: { fontSize: 18, fontWeight: "800", color: C.text },
  cardDesc: { fontSize: 14, color: C.textSub },
  cardMeta: { flexDirection: "row", gap: SP.md, marginTop: 4, flexWrap: "wrap" },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 3 },
  metaText: { fontSize: 12, color: C.textSub, maxWidth: 150 },
  empty: { fontSize: 17, fontWeight: "700", color: C.text, marginTop: SP.md },
  emptySub: { fontSize: 14, color: C.textSub, marginTop: 4 },
  mapWrap: { flex: 1 },
  mapBg: { flex: 1, backgroundColor: "#EEF2F7", position: "relative", overflow: "hidden" },
  mapHint: { position: "absolute", top: 16, left: 16, fontSize: 10, fontWeight: "900", color: C.textSub, letterSpacing: 3 },
  gridLine: { position: "absolute", backgroundColor: "rgba(0,85,255,0.08)" },
  pin: { position: "absolute", backgroundColor: C.accent, paddingHorizontal: 10, paddingVertical: 6, borderRadius: R.pill, borderWidth: 2, borderColor: "#fff", transform: [{ translateX: -25 }, { translateY: -16 }] },
  pinText: { color: "#fff", fontWeight: "900", fontSize: 11 },
  mapSheet: { backgroundColor: C.bg, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: SP.lg, borderTopWidth: 1, borderColor: C.border, paddingBottom: SP.lg },
  sheetTitle: { fontSize: 14, fontWeight: "900", color: C.text, letterSpacing: 0.5 },
  miniCard: { backgroundColor: C.bgSoft, padding: SP.md, borderRadius: R.lg, width: 180, gap: 4 },
  miniPay: { fontSize: 20, fontWeight: "900", color: C.accent },
  miniTitle: { fontSize: 13, fontWeight: "700", color: C.text },
  miniLoc: { fontSize: 11, color: C.textSub },
});
