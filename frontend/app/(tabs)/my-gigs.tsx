import { useState, useCallback } from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth, apiFetch } from "@/src/contexts/AuthContext";
import { C, R, SP } from "@/src/theme";

type Job = { id: string; title: string; pay: number; status: string; poster_id: string; worker_id?: string; location_name: string; category: string };

export default function MyGigs() {
  const { token, user } = useAuth();
  const router = useRouter();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [tab, setTab] = useState<"posted" | "accepted">("posted");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try { setJobs(await apiFetch(token, "/jobs/mine")); } catch {}
    setLoading(false);
  }, [token]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const filtered = jobs.filter(j => tab === "posted" ? j.poster_id === user?.id : j.worker_id === user?.id);

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <Text style={s.h1}>My Gigs</Text>
      </View>
      <View style={s.tabs}>
        <TouchableOpacity testID="tab-posted" style={[s.tab, tab === "posted" && s.tabActive]} onPress={() => setTab("posted")}>
          <Text style={[s.tabText, tab === "posted" && s.tabTextActive]}>Posted</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="tab-accepted" style={[s.tab, tab === "accepted" && s.tabActive]} onPress={() => setTab("accepted")}>
          <Text style={[s.tabText, tab === "accepted" && s.tabTextActive]}>Accepted</Text>
        </TouchableOpacity>
      </View>

      {loading ? <ActivityIndicator style={{ marginTop: 40 }} color={C.accent} /> : (
        <ScrollView contentContainerStyle={{ padding: SP.lg, paddingBottom: 100 }}>
          {filtered.length === 0 ? (
            <Text style={s.empty}>{tab === "posted" ? "You haven't posted any gigs yet." : "You haven't accepted any gigs yet."}</Text>
          ) : filtered.map(j => (
            <TouchableOpacity key={j.id} testID={`mygig-${j.id}`} style={s.card} onPress={() => router.push(`/job/${j.id}`)}>
              <View style={s.cardTop}>
                <View style={[s.statusPill, statusColor(j.status)]}>
                  <Text style={s.statusText}>{j.status.toUpperCase()}</Text>
                </View>
                <Text style={s.pay}>${j.pay.toFixed(0)}</Text>
              </View>
              <Text style={s.title}>{j.title}</Text>
              <View style={s.bottom}>
                <Ionicons name="location-outline" size={14} color={C.textSub} />
                <Text style={s.loc}>{j.location_name}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function statusColor(status: string) {
  if (status === "open") return { backgroundColor: "#E0F2FE" };
  if (status === "accepted") return { backgroundColor: "#FEF3C7" };
  if (status === "completed") return { backgroundColor: "#D1FAE5" };
  return { backgroundColor: C.bgSoft };
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: { paddingHorizontal: SP.lg, paddingTop: SP.md },
  h1: { fontSize: 30, fontWeight: "900", color: C.text, letterSpacing: -0.5 },
  tabs: { flexDirection: "row", paddingHorizontal: SP.lg, paddingVertical: SP.md, gap: SP.sm },
  tab: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: R.pill, borderWidth: 1, borderColor: C.border },
  tabActive: { backgroundColor: C.text, borderColor: C.text },
  tabText: { fontWeight: "800", color: C.textSub, fontSize: 13 },
  tabTextActive: { color: "#fff" },
  card: { backgroundColor: C.bg, borderWidth: 1, borderColor: C.border, borderRadius: R.xl, padding: SP.lg, marginBottom: SP.md, gap: SP.sm },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: R.pill },
  statusText: { fontSize: 10, fontWeight: "900", color: C.text, letterSpacing: 1 },
  pay: { fontSize: 22, fontWeight: "900", color: C.text },
  title: { fontSize: 17, fontWeight: "800", color: C.text },
  bottom: { flexDirection: "row", alignItems: "center", gap: 4 },
  loc: { fontSize: 12, color: C.textSub },
  empty: { textAlign: "center", color: C.textSub, marginTop: 60, fontSize: 15 },
});
