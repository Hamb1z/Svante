import { useEffect, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ActivityIndicator, Platform } from "react-native";
import { MapView, Marker, PROVIDER_DEFAULT } from "@/src/components/Map";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth, apiFetch } from "@/src/contexts/AuthContext";
import { C, R, SP } from "@/src/theme";
import { getCurrentLocation } from "@/src/utils/location";

export default function JobMap() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token, user } = useAuth();
  const router = useRouter();
  const [job, setJob] = useState<any>(null);
  const [me, setMe] = useState<{ lat: number; lng: number } | null>(null);
  const [otherLoc, setOtherLoc] = useState<{ lat: number; lng: number; name: string } | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    try {
      const j = await apiFetch(token, `/jobs/${id}`);
      setJob(j);
      // If accepted, fetch the other party's live location
      if (j.status === "accepted" && (j.poster_id === user?.id || j.worker_id === user?.id)) {
        const otherId = j.poster_id === user?.id ? j.worker_id : j.poster_id;
        const otherName = j.poster_id === user?.id ? j.worker_name : j.poster_name;
        if (otherId) {
          try {
            const u = await apiFetch(token, `/users/${otherId}`);
            if (u.current_lat && u.current_lng) {
              setOtherLoc({ lat: u.current_lat, lng: u.current_lng, name: otherName });
            }
          } catch {}
        }
      }
    } catch {}
    setLoading(false);
  }

  useEffect(() => { load(); }, [id]);

  // Update my location + poll the other every 10s for live tracking
  useEffect(() => {
    let mounted = true;
    (async () => {
      const loc = await getCurrentLocation();
      if (mounted && loc) {
        setMe(loc);
        apiFetch(token, "/users/me/location", { method: "POST", body: JSON.stringify(loc) }).catch(() => {});
      }
    })();
    const t = setInterval(() => { load(); }, 10000);
    return () => { mounted = false; clearInterval(t); };
  }, [id]);

  if (loading || !job) return <View style={s.center}><ActivityIndicator color={C.accent} /></View>;

  const region: any = {
    latitude: job.lat,
    longitude: job.lng,
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
  };

  return (
    <SafeAreaView style={s.safe} edges={["top"]}>
      <View style={s.header}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={s.iconBtn}><Ionicons name="chevron-back" size={22} color={C.text} /></TouchableOpacity>
        <Text style={s.title}>Jobbets plats</Text>
        <View style={{ width: 40 }} />
      </View>

      <MapView provider={PROVIDER_DEFAULT} style={{ flex: 1 }} initialRegion={region} showsUserLocation={!!me} showsMyLocationButton>
        {Platform.OS !== "web" ? (
          <>
            <Marker coordinate={{ latitude: job.lat, longitude: job.lng }} pinColor={job.is_premium ? "gold" : "red"}>
              <View style={[s.jobPin, job.is_premium && s.jobPinPremium]}>
                <Text style={[s.pinText, job.is_premium && { color: "#000" }]}>📍 Jobb · {job.pay.toFixed(0)} kr</Text>
              </View>
            </Marker>
            {otherLoc ? (
              <Marker coordinate={{ latitude: otherLoc.lat, longitude: otherLoc.lng }} pinColor="green">
                <View style={s.workerPin}>
                  <Text style={s.pinText}>👷 {otherLoc.name}</Text>
                </View>
              </Marker>
            ) : null}
          </>
        ) : null}
      </MapView>

      <View style={s.infoBar}>
        <View style={s.legendRow}>
          <View style={[s.legendDot, { backgroundColor: job.is_premium ? "#FFD700" : C.accent }]} />
          <Text style={s.legendText}>{job.location_name}</Text>
        </View>
        {me ? (
          <View style={s.legendRow}>
            <View style={[s.legendDot, { backgroundColor: "#22C55E" }]} />
            <Text style={s.legendText}>Din plats (visas på kartan)</Text>
          </View>
        ) : (
          <View style={s.legendRow}>
            <Ionicons name="warning-outline" size={14} color={C.orange} />
            <Text style={[s.legendText, { color: C.orange }]}>Aktivera plats för att se din position</Text>
          </View>
        )}
        {otherLoc ? (
          <View style={s.legendRow}>
            <View style={[s.legendDot, { backgroundColor: "#0EA5E9" }]} />
            <Text style={s.legendText}>{otherLoc.name} (live)</Text>
          </View>
        ) : job.status === "accepted" ? (
          <Text style={s.hint}>Motpartens position visas när hen delar plats.</Text>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: C.bg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: SP.lg, paddingVertical: SP.md, borderBottomWidth: 1, borderColor: C.border },
  iconBtn: { padding: 8, backgroundColor: C.bgSoft, borderRadius: 999 },
  title: { fontSize: 17, fontWeight: "800", color: C.text },
  jobPin: { backgroundColor: C.accent, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 2, borderColor: "#fff" },
  jobPinPremium: { backgroundColor: "#FFD700" },
  workerPin: { backgroundColor: "#0EA5E9", paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 2, borderColor: "#fff" },
  pinText: { color: "#fff", fontWeight: "900", fontSize: 11 },
  infoBar: { padding: SP.lg, borderTopWidth: 1, borderColor: C.border, backgroundColor: C.bg, gap: SP.sm },
  legendRow: { flexDirection: "row", alignItems: "center", gap: SP.sm },
  legendDot: { width: 12, height: 12, borderRadius: 6 },
  legendText: { fontSize: 14, color: C.text, fontWeight: "600", flex: 1 },
  hint: { fontSize: 12, color: C.textSub, fontStyle: "italic" },
});
