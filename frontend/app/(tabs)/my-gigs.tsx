import { useState, useCallback } from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth, apiFetch } from "@/src/contexts/AuthContext";
import { C, R, SP } from "@/src/theme";
import { catLabel, STATUS_SV } from "@/src/categories";

type Job = { id: string; title: string; pay: number; status: string; poster_id: string; worker_id?: string; location_name: string; category: string; estimated_time?: string };
type App = { id: string; status: string; created_at: string; job?: Job };

export default function MyGigs() {
  const { token, user } = useAuth();
  const router = useRouter();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [apps, setApps] = useState<App[]>([]);
  const [tab, setTab] = useState<"posted" | "applied" | "working">("posted");
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const [j, a] = await Promise.all([
        apiFetch(token, "/jobs/mine"),
        apiFetch(token, "/applications/mine"),
      ]);
      setJobs(j); setApps(a);
    } catch {}
    setLoading(false);
  }, [token]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const posted = jobs.filter(j => j.poster_id === user?.id);
  const working = jobs.filter(j => j.worker_id === user?.id);

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <Text style={s.h1}>Mina jobb</Text>
      </View>
      <View style={s.tabs}>
        <TouchableOpacity testID="tab-posted" style={[s.tab, tab === "posted" && s.tabActive]} onPress={() => setTab("posted")}>
          <Text style={[s.tabText, tab === "posted" && s.tabTextActive]}>Mina annonser ({posted.length})</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="tab-applied" style={[s.tab, tab === "applied" && s.tabActive]} onPress={() => setTab("applied")}>
          <Text style={[s.tabText, tab === "applied" && s.tabTextActive]}>Ansökningar ({apps.length})</Text>
        </TouchableOpacity>
        <TouchableOpacity testID="tab-working" style={[s.tab, tab === "working" && s.tabActive]} onPress={() => setTab("working")}>
          <Text style={[s.tabText, tab === "working" && s.tabTextActive]}>Aktiva ({working.length})</Text>
        </TouchableOpacity>
      </View>

      {loading ? <ActivityIndicator style={{ marginTop: 40 }} color={C.accent} /> : (
        <ScrollView contentContainerStyle={{ padding: SP.lg, paddingBottom: 100 }}>
          {tab === "posted" && (posted.length === 0 ? (
            <Text style={s.empty}>Du har inte lagt upp några annonser ännu.</Text>
          ) : posted.map(j => (
            <TouchableOpacity key={j.id} testID={`mygig-${j.id}`} style={s.card} onPress={() => router.push(`/job/${j.id}`)}>
              <JobRow j={j} />
            </TouchableOpacity>
          )))}

          {tab === "applied" && (apps.length === 0 ? (
            <Text style={s.empty}>Du har inte ansökt om några jobb ännu.</Text>
          ) : apps.map(a => a.job ? (
            <TouchableOpacity key={a.id} style={s.card} onPress={() => router.push(`/job/${a.job!.id}`)}>
              <View style={s.cardTop}>
                <View style={[s.statusPill, appStatusColor(a.status)]}>
                  <Text style={s.statusText}>{STATUS_SV[a.status] || a.status.toUpperCase()}</Text>
                </View>
                <Text style={s.pay}>{a.job.pay.toFixed(0)} kr</Text>
              </View>
              <Text style={s.title}>{a.job.title}</Text>
              <Text style={s.cat}>{catLabel(a.job.category)} · {a.job.location_name}</Text>
            </TouchableOpacity>
          ) : null))}

          {tab === "working" && (working.length === 0 ? (
            <Text style={s.empty}>Du har inga aktiva uppdrag ännu.</Text>
          ) : working.map(j => (
            <TouchableOpacity key={j.id} style={s.card} onPress={() => router.push(`/job/${j.id}`)}>
              <JobRow j={j} />
            </TouchableOpacity>
          )))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function JobRow({ j }: { j: Job }) {
  return (
    <>
      <View style={s.cardTop}>
        <View style={[s.statusPill, statusColor(j.status)]}>
          <Text style={s.statusText}>{STATUS_SV[j.status] || j.status.toUpperCase()}</Text>
        </View>
        <Text style={s.pay}>{j.pay.toFixed(0)} kr</Text>
      </View>
      <Text style={s.title}>{j.title}</Text>
      <View style={s.bottom}>
        <Ionicons name="location-outline" size={13} color={C.textSub} />
        <Text style={s.cat}>{catLabel(j.category)} · {j.location_name}</Text>
      </View>
    </>
  );
}

function statusColor(status: string) {
  if (status === "open") return { backgroundColor: "#E0F2FE" };
  if (status === "accepted") return { backgroundColor: "#FEF3C7" };
  if (status === "completed") return { backgroundColor: "#D1FAE5" };
  return { backgroundColor: C.bgSoft };
}
function appStatusColor(status: string) {
  if (status === "pending") return { backgroundColor: "#FEF3C7" };
  if (status === "accepted") return { backgroundColor: "#D1FAE5" };
  if (status === "rejected") return { backgroundColor: "#FEE2E2" };
  return { backgroundColor: C.bgSoft };
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: { paddingHorizontal: SP.lg, paddingTop: SP.md },
  h1: { fontSize: 30, fontWeight: "900", color: C.text, letterSpacing: -0.5 },
  tabs: { flexDirection: "row", paddingHorizontal: SP.lg, paddingVertical: SP.md, gap: SP.sm },
  tab: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: R.pill, borderWidth: 1, borderColor: C.border },
  tabActive: { backgroundColor: C.text, borderColor: C.text },
  tabText: { fontWeight: "800", color: C.textSub, fontSize: 12 },
  tabTextActive: { color: "#fff" },
  card: { backgroundColor: C.bg, borderWidth: 1, borderColor: C.border, borderRadius: R.xl, padding: SP.lg, marginBottom: SP.md, gap: SP.sm },
  cardTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: R.pill },
  statusText: { fontSize: 10, fontWeight: "900", color: C.text, letterSpacing: 1 },
  pay: { fontSize: 22, fontWeight: "900", color: C.text },
  title: { fontSize: 17, fontWeight: "800", color: C.text },
  cat: { fontSize: 13, color: C.textSub },
  bottom: { flexDirection: "row", alignItems: "center", gap: 4 },
  empty: { textAlign: "center", color: C.textSub, marginTop: 60, fontSize: 15 },
});
