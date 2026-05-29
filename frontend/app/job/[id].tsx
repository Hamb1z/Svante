import { useEffect, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth, apiFetch } from "@/src/contexts/AuthContext";
import { C, R, SP } from "@/src/theme";

type Job = {
  id: string; title: string; description: string; pay: number; category: string;
  location_name: string; lat: number; lng: number; status: string;
  poster_id: string; poster_name: string; worker_id?: string; worker_name?: string;
};

export default function JobDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token, user, refresh } = useAuth();
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [rating, setRating] = useState(5);
  const [review, setReview] = useState("");

  async function load() {
    try { setJob(await apiFetch(token, `/jobs/${id}`)); } catch {}
    setLoading(false);
  }
  useEffect(() => { load(); }, [id]);

  if (loading) return <View style={s.center}><ActivityIndicator color={C.accent} /></View>;
  if (!job) return <View style={s.center}><Text>Job not found</Text></View>;

  const isPoster = job.poster_id === user?.id;
  const isWorker = job.worker_id === user?.id;
  const otherId = isPoster ? job.worker_id : job.poster_id;

  async function accept() {
    setBusy(true);
    try { await apiFetch(token, `/jobs/${job!.id}/accept`, { method: "POST" }); await load(); }
    catch (e: any) { Alert.alert("Error", e.message); } finally { setBusy(false); }
  }
  async function complete() {
    setBusy(true);
    try { await apiFetch(token, `/jobs/${job!.id}/complete`, { method: "POST" }); await load(); await refresh(); Alert.alert("Done", "Payment transferred!"); }
    catch (e: any) { Alert.alert("Error", e.message); } finally { setBusy(false); }
  }
  async function submitRating() {
    setBusy(true);
    try { await apiFetch(token, "/ratings", { method: "POST", body: JSON.stringify({ job_id: job!.id, rating, review }) }); Alert.alert("Thanks!", "Rating submitted"); setReview(""); }
    catch (e: any) { Alert.alert("Error", e.message); } finally { setBusy(false); }
  }

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.topbar}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={s.iconBtn}><Ionicons name="chevron-back" size={22} color={C.text} /></TouchableOpacity>
        <Text style={s.topTitle}>Gig details</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: SP.lg, paddingBottom: 140 }}>
        <View style={[s.statusPill, statusColor(job.status)]}><Text style={s.statusText}>{job.status.toUpperCase()}</Text></View>
        <Text style={s.title}>{job.title}</Text>
        <Text style={s.pay}>${job.pay.toFixed(0)}</Text>

        <View style={s.mapBox}>
          <Ionicons name="location" size={32} color={C.accent} />
          <Text style={s.locName}>{job.location_name}</Text>
          <Text style={s.coords}>{job.lat.toFixed(4)}, {job.lng.toFixed(4)}</Text>
        </View>

        <Text style={s.sectionLabel}>DESCRIPTION</Text>
        <Text style={s.desc}>{job.description}</Text>

        <Text style={s.sectionLabel}>POSTED BY</Text>
        <Text style={s.poster}>{job.poster_name}</Text>
        {job.worker_name ? (<>
          <Text style={s.sectionLabel}>ACCEPTED BY</Text>
          <Text style={s.poster}>{job.worker_name}</Text>
        </>) : null}

        {(isPoster || isWorker) && otherId ? (
          <TouchableOpacity testID="msg-btn" style={s.msgBtn} onPress={() => router.push(`/chat/${otherId}?job=${job.id}`)}>
            <Ionicons name="chatbubble-outline" size={18} color={C.text} />
            <Text style={s.msgText}>Message {isPoster ? job.worker_name : job.poster_name}</Text>
          </TouchableOpacity>
        ) : null}

        {job.status === "completed" && (isPoster || isWorker) ? (
          <View style={s.ratingBox}>
            <Text style={s.sectionLabel}>RATE THE OTHER PARTY</Text>
            <View style={{ flexDirection: "row", gap: 6, marginBottom: SP.md }}>
              {[1,2,3,4,5].map(n => (
                <TouchableOpacity key={n} testID={`star-${n}`} onPress={() => setRating(n)}>
                  <Ionicons name={n <= rating ? "star" : "star-outline"} size={28} color={C.orange} />
                </TouchableOpacity>
              ))}
            </View>
            <TextInput testID="review-input" style={s.input} value={review} onChangeText={setReview} placeholder="Leave a review (optional)" placeholderTextColor={C.textSub} multiline />
            <TouchableOpacity testID="submit-rating" style={s.actionBtn} onPress={submitRating} disabled={busy}>
              <Text style={s.actionText}>Submit rating</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </ScrollView>

      <View style={s.bottomBar}>
        {job.status === "open" && !isPoster ? (
          <TouchableOpacity testID="accept-btn" style={s.actionBtn} onPress={accept} disabled={busy}>
            <Text style={s.actionText}>{busy ? "..." : "Accept gig"}</Text>
          </TouchableOpacity>
        ) : job.status === "accepted" && isPoster ? (
          <TouchableOpacity testID="complete-btn" style={[s.actionBtn, { backgroundColor: C.green }]} onPress={complete} disabled={busy}>
            <Text style={s.actionText}>{busy ? "..." : "Mark complete & pay"}</Text>
          </TouchableOpacity>
        ) : job.status === "open" && isPoster ? (
          <View style={[s.actionBtn, { backgroundColor: C.bgSoft }]}><Text style={[s.actionText, { color: C.textSub }]}>Awaiting worker</Text></View>
        ) : null}
      </View>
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
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: C.bg },
  topbar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: SP.lg, paddingVertical: SP.md, borderBottomWidth: 1, borderColor: C.border },
  iconBtn: { padding: 8, backgroundColor: C.bgSoft, borderRadius: 999 },
  topTitle: { fontSize: 16, fontWeight: "800", color: C.text },
  statusPill: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statusText: { fontSize: 10, fontWeight: "900", letterSpacing: 1.5 },
  title: { fontSize: 28, fontWeight: "900", color: C.text, marginTop: SP.md, letterSpacing: -0.5 },
  pay: { fontSize: 48, fontWeight: "900", color: C.accent, marginTop: SP.sm },
  mapBox: { backgroundColor: "#EEF2F7", borderRadius: R.lg, padding: SP.lg, alignItems: "center", marginTop: SP.lg, gap: 4 },
  locName: { fontSize: 16, fontWeight: "800", color: C.text },
  coords: { fontSize: 12, color: C.textSub },
  sectionLabel: { fontSize: 11, fontWeight: "900", color: C.textSub, letterSpacing: 2, marginTop: SP.xl, marginBottom: SP.sm },
  desc: { fontSize: 15, color: C.text, lineHeight: 22 },
  poster: { fontSize: 16, fontWeight: "700", color: C.text },
  msgBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: C.bgSoft, paddingVertical: 14, borderRadius: 999, marginTop: SP.xl },
  msgText: { fontWeight: "800", color: C.text },
  ratingBox: { marginTop: SP.lg },
  input: { backgroundColor: C.bgSoft, borderRadius: R.md, padding: 14, fontSize: 15, color: C.text, minHeight: 70 },
  bottomBar: { position: "absolute", left: 0, right: 0, bottom: 0, padding: SP.lg, backgroundColor: C.bg, borderTopWidth: 1, borderColor: C.border },
  actionBtn: { backgroundColor: C.accent, paddingVertical: 16, borderRadius: 999, alignItems: "center", marginTop: SP.md },
  actionText: { color: "#fff", fontSize: 16, fontWeight: "800" },
});
