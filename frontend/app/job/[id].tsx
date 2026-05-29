import { useEffect, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, TextInput, Image, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth, apiFetch } from "@/src/contexts/AuthContext";
import { C, R, SP } from "@/src/theme";
import { catLabel, STATUS_SV } from "@/src/categories";

type Job = {
  id: string; title: string; description: string; pay: number; category: string;
  location_name: string; lat: number; lng: number; status: string;
  estimated_time?: string; image_b64?: string;
  poster_id: string; poster_name: string; worker_id?: string; worker_name?: string;
};

type App = {
  id: string; applicant_id: string; applicant_name: string; message: string;
  status: string; applicant?: any;
};

export default function JobDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token, user, refresh } = useAuth();
  const router = useRouter();
  const [job, setJob] = useState<Job | null>(null);
  const [apps, setApps] = useState<App[]>([]);
  const [hasApplied, setHasApplied] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [showApply, setShowApply] = useState(false);
  const [applyMsg, setApplyMsg] = useState("");
  const [rating, setRating] = useState(5);
  const [review, setReview] = useState("");

  async function load() {
    try {
      const j = await apiFetch(token, `/jobs/${id}`);
      setJob(j);
      if (j.poster_id === user?.id) {
        const a = await apiFetch(token, `/jobs/${j.id}/applications`);
        setApps(a);
      } else {
        const mine = await apiFetch(token, `/applications/mine`);
        setHasApplied(mine.some((a: any) => a.job_id === j.id && a.status !== "rejected"));
      }
    } catch {}
    setLoading(false);
  }
  useEffect(() => { if (token) load(); }, [id, token]);

  if (loading) return <View style={s.center}><ActivityIndicator color={C.accent} /></View>;
  if (!job) return <View style={s.center}><Text>Jobb ej hittat</Text></View>;

  const isPoster = job.poster_id === user?.id;
  const isWorker = job.worker_id === user?.id;
  const otherId = isPoster ? job.worker_id : job.poster_id;

  async function applyJob() {
    setBusy(true);
    try {
      await apiFetch(token, `/jobs/${job!.id}/apply`, { method: "POST", body: JSON.stringify({ message: applyMsg }) });
      Alert.alert("Skickat", "Din ansökan har skickats!");
      setShowApply(false); setApplyMsg("");
      await load();
    } catch (e: any) { Alert.alert("Fel", e.message); } finally { setBusy(false); }
  }
  async function acceptApp(aid: string) {
    setBusy(true);
    try { await apiFetch(token, `/applications/${aid}/accept`, { method: "POST" }); await load(); }
    catch (e: any) { Alert.alert("Fel", e.message); } finally { setBusy(false); }
  }
  async function rejectApp(aid: string) {
    setBusy(true);
    try { await apiFetch(token, `/applications/${aid}/reject`, { method: "POST" }); await load(); }
    catch (e: any) { Alert.alert("Fel", e.message); } finally { setBusy(false); }
  }
  async function complete() {
    setBusy(true);
    try { await apiFetch(token, `/jobs/${job!.id}/complete`, { method: "POST" }); await load(); await refresh(); Alert.alert("Klart!", "Betalningen är överförd."); }
    catch (e: any) { Alert.alert("Fel", e.message); } finally { setBusy(false); }
  }
  async function submitRating() {
    setBusy(true);
    try { await apiFetch(token, "/ratings", { method: "POST", body: JSON.stringify({ job_id: job!.id, rating, review }) }); Alert.alert("Tack!", "Ditt omdöme är sparat"); setReview(""); }
    catch (e: any) { Alert.alert("Fel", e.message); } finally { setBusy(false); }
  }
  async function report() {
    Alert.alert("Anmäl", "Vill du anmäla denna annons?", [
      { text: "Avbryt", style: "cancel" },
      { text: "Anmäl", style: "destructive", onPress: async () => {
        try { await apiFetch(token, "/reports", { method: "POST", body: JSON.stringify({ target_type: "job", target_id: job!.id, reason: "Användaranmälan" }) }); Alert.alert("Tack", "Anmälan är skickad."); }
        catch (e: any) { Alert.alert("Fel", e.message); }
      }},
    ]);
  }
  async function deleteJob() {
    Alert.alert("Ta bort annons", "Är du säker på att du vill ta bort denna annons? Detta går inte att ångra.", [
      { text: "Avbryt", style: "cancel" },
      { text: "Ta bort", style: "destructive", onPress: async () => {
        try {
          await apiFetch(token, `/jobs/${job!.id}`, { method: "DELETE" });
          Alert.alert("Borttaget", "Annonsen är borttagen");
          router.back();
        } catch (e: any) { Alert.alert("Fel", e.message); }
      }},
    ]);
  }

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.topbar}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={s.iconBtn}><Ionicons name="chevron-back" size={22} color={C.text} /></TouchableOpacity>
        <Text style={s.topTitle}>Jobbdetaljer</Text>
        <View style={{ flexDirection: "row", gap: 6 }}>
          <TouchableOpacity testID="job-map-btn" onPress={() => router.push(`/job/${job!.id}/map`)} style={s.iconBtn}><Ionicons name="map-outline" size={20} color={C.accent} /></TouchableOpacity>
          <TouchableOpacity testID="report-btn" onPress={report} style={s.iconBtn}><Ionicons name="flag-outline" size={20} color={C.red} /></TouchableOpacity>
        </View>
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ paddingBottom: 140 }}>
          {job.image_b64 ? <Image source={{ uri: job.image_b64 }} style={s.heroImg} /> : null}
          <View style={{ padding: SP.lg, gap: SP.sm }}>
            <View style={{ flexDirection: "row", gap: SP.sm, alignItems: "center" }}>
              <View style={[s.statusPill, statusColor(job.status)]}><Text style={s.statusText}>{STATUS_SV[job.status] || job.status.toUpperCase()}</Text></View>
              {job.is_premium ? <View style={[s.statusPill, { backgroundColor: "#FFD700" }]}><Text style={[s.statusText, { color: "#000" }]}>⚡ PREMIUM · BRÅDSKANDE</Text></View> : null}
            </View>
            <Text style={s.title}>{job.title}</Text>
            <Text style={s.pay}>{job.pay.toFixed(0)} kr</Text>

            <View style={s.infoBox}>
              <View style={s.infoRow}>
                <Ionicons name="pricetag-outline" size={16} color={C.textSub} />
                <Text style={s.infoText}>{catLabel(job.category)}</Text>
              </View>
              <View style={s.infoRow}>
                <Ionicons name="location-outline" size={16} color={C.textSub} />
                <Text style={s.infoText}>{job.location_name}</Text>
              </View>
              {job.estimated_time ? (
                <View style={s.infoRow}>
                  <Ionicons name="time-outline" size={16} color={C.textSub} />
                  <Text style={s.infoText}>Tidsåtgång: {job.estimated_time}</Text>
                </View>
              ) : null}
            </View>

            <Text style={s.sectionLabel}>BESKRIVNING</Text>
            <Text style={s.desc}>{job.description}</Text>

            <Text style={s.sectionLabel}>LAGT UPP AV</Text>
            <TouchableOpacity onPress={() => router.push(`/user/${job.poster_id}`)}>
              <Text style={s.poster}>{job.poster_name}</Text>
            </TouchableOpacity>
            {job.worker_name ? (<>
              <Text style={s.sectionLabel}>UTFÖRS AV</Text>
              <TouchableOpacity onPress={() => router.push(`/user/${job.worker_id}`)}>
                <Text style={s.poster}>{job.worker_name}</Text>
              </TouchableOpacity>
            </>) : null}

            {(isPoster || isWorker) && otherId && job.status === "accepted" ? (
              <TouchableOpacity testID="msg-btn" style={s.msgBtn} onPress={() => router.push(`/chat/${otherId}?job=${job.id}`)}>
                <Ionicons name="chatbubble-outline" size={18} color={C.text} />
                <Text style={s.msgText}>Chatta med {isPoster ? job.worker_name : job.poster_name}</Text>
              </TouchableOpacity>
            ) : null}

            {/* Applications (poster only) */}
            {isPoster && job.status === "open" && (
              <>
                <Text style={s.sectionLabel}>ANSÖKNINGAR ({apps.length})</Text>
                {apps.length === 0 ? <Text style={s.empty}>Inga ansökningar än.</Text> : apps.map(a => (
                  <View key={a.id} style={s.appCard}>
                    <TouchableOpacity onPress={() => router.push(`/user/${a.applicant_id}`)} style={s.appHead}>
                      {a.applicant?.avatar_b64 ? <Image source={{ uri: a.applicant.avatar_b64 }} style={s.appAvatar} /> :
                        <View style={[s.appAvatar, s.appAvatarFb]}><Text style={{ color: "#fff", fontWeight: "900" }}>{(a.applicant_name || "?").charAt(0).toUpperCase()}</Text></View>}
                      <View style={{ flex: 1 }}>
                        <Text style={s.appName}>{a.applicant_name}</Text>
                        {a.applicant ? (
                          <Text style={s.appMeta}>
                            {a.applicant.age} år · ⭐ {a.applicant.rating_avg.toFixed(1)} ({a.applicant.rating_count}) {a.applicant.has_vehicle ? "· 🚗" : ""}
                          </Text>
                        ) : null}
                      </View>
                    </TouchableOpacity>
                    {a.message ? <Text style={s.appMsg}>"{a.message}"</Text> : null}
                    <View style={{ flexDirection: "row", gap: SP.sm }}>
                      <TouchableOpacity testID={`accept-app-${a.id}`} style={[s.smallBtn, { backgroundColor: C.green }]} onPress={() => acceptApp(a.id)} disabled={busy}>
                        <Text style={s.smallBtnText}>Acceptera</Text>
                      </TouchableOpacity>
                      <TouchableOpacity testID={`reject-app-${a.id}`} style={[s.smallBtn, { backgroundColor: C.bgSoft }]} onPress={() => rejectApp(a.id)} disabled={busy}>
                        <Text style={[s.smallBtnText, { color: C.text }]}>Avvisa</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </>
            )}

            {job.status === "completed" && (isPoster || isWorker) ? (
              <View style={s.ratingBox}>
                <Text style={s.sectionLabel}>BETYGSÄTT MOTPARTEN</Text>
                <View style={{ flexDirection: "row", gap: 6, marginBottom: SP.md }}>
                  {[1,2,3,4,5].map(n => (
                    <TouchableOpacity key={n} testID={`star-${n}`} onPress={() => setRating(n)}>
                      <Ionicons name={n <= rating ? "star" : "star-outline"} size={30} color={C.orange} />
                    </TouchableOpacity>
                  ))}
                </View>
                <TextInput testID="review-input" style={s.reviewInput} value={review} onChangeText={setReview} placeholder="Lämna ett omdöme (valfritt)" placeholderTextColor={C.textSub} multiline />
                <TouchableOpacity testID="submit-rating" style={s.actionBtn} onPress={submitRating} disabled={busy}>
                  <Text style={s.actionText}>Skicka betyg</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        </ScrollView>

        <View style={s.bottomBar}>
          {job.status === "open" && !isPoster && !hasApplied ? (
            !showApply ? (
              <TouchableOpacity testID="apply-btn" style={s.actionBtn} onPress={() => setShowApply(true)}>
                <Text style={s.actionText}>Ansök om jobbet</Text>
              </TouchableOpacity>
            ) : (
              <View style={{ gap: SP.sm }}>
                <TextInput testID="apply-msg" style={s.reviewInput} value={applyMsg} onChangeText={setApplyMsg} placeholder="Kort meddelande till annonsören (valfritt)" placeholderTextColor={C.textSub} multiline />
                <View style={{ flexDirection: "row", gap: SP.sm }}>
                  <TouchableOpacity style={[s.actionBtn, { flex: 1, backgroundColor: C.bgSoft }]} onPress={() => setShowApply(false)}>
                    <Text style={[s.actionText, { color: C.text }]}>Avbryt</Text>
                  </TouchableOpacity>
                  <TouchableOpacity testID="apply-submit" style={[s.actionBtn, { flex: 2 }]} onPress={applyJob} disabled={busy}>
                    <Text style={s.actionText}>{busy ? "..." : "Skicka ansökan"}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )
          ) : job.status === "open" && hasApplied ? (
            <View style={[s.actionBtn, { backgroundColor: C.bgSoft }]}><Text style={[s.actionText, { color: C.textSub }]}>Ansökan skickad</Text></View>
          ) : job.status === "accepted" && isPoster ? (
            <TouchableOpacity testID="complete-btn" style={[s.actionBtn, { backgroundColor: C.green }]} onPress={complete} disabled={busy}>
              <Text style={s.actionText}>{busy ? "..." : "Markera klart & betala"}</Text>
            </TouchableOpacity>
          ) : job.status === "open" && isPoster ? (
            <View style={{ flexDirection: "row", gap: SP.sm }}>
              <TouchableOpacity testID="delete-job-btn" style={[s.actionBtn, { flex: 1, backgroundColor: C.red }]} onPress={deleteJob} disabled={busy}>
                <Text style={s.actionText}>Ta bort annons</Text>
              </TouchableOpacity>
              <View style={[s.actionBtn, { flex: 1, backgroundColor: C.bgSoft }]}><Text style={[s.actionText, { color: C.textSub }]}>Inväntar arbetare</Text></View>
            </View>
          ) : null}
        </View>
      </KeyboardAvoidingView>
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
  heroImg: { width: "100%", height: 220 },
  statusPill: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  statusText: { fontSize: 10, fontWeight: "900", letterSpacing: 1.5 },
  title: { fontSize: 26, fontWeight: "900", color: C.text, marginTop: SP.sm, letterSpacing: -0.5 },
  pay: { fontSize: 42, fontWeight: "900", color: C.accent, marginTop: SP.sm },
  infoBox: { backgroundColor: C.bgSoft, borderRadius: R.lg, padding: SP.md, marginTop: SP.md, gap: SP.sm },
  infoRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  infoText: { fontSize: 14, color: C.text, fontWeight: "600" },
  sectionLabel: { fontSize: 11, fontWeight: "900", color: C.textSub, letterSpacing: 2, marginTop: SP.lg, marginBottom: SP.sm },
  desc: { fontSize: 15, color: C.text, lineHeight: 22 },
  poster: { fontSize: 16, fontWeight: "700", color: C.accent },
  msgBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: C.bgSoft, paddingVertical: 14, borderRadius: 999, marginTop: SP.lg },
  msgText: { fontWeight: "800", color: C.text },
  appCard: { backgroundColor: C.bgSoft, borderRadius: R.lg, padding: SP.md, marginBottom: SP.sm, gap: SP.sm },
  appHead: { flexDirection: "row", alignItems: "center", gap: SP.md },
  appAvatar: { width: 44, height: 44, borderRadius: 22 },
  appAvatarFb: { backgroundColor: C.accent, alignItems: "center", justifyContent: "center" },
  appName: { fontWeight: "800", color: C.text, fontSize: 15 },
  appMeta: { fontSize: 12, color: C.textSub, marginTop: 2 },
  appMsg: { fontStyle: "italic", color: C.textSub, fontSize: 14 },
  smallBtn: { flex: 1, paddingVertical: 10, borderRadius: 999, alignItems: "center" },
  smallBtnText: { color: "#fff", fontWeight: "800", fontSize: 14 },
  empty: { color: C.textSub, textAlign: "center", paddingVertical: SP.md },
  ratingBox: { marginTop: SP.md },
  reviewInput: { backgroundColor: C.bgSoft, borderRadius: R.md, padding: 14, fontSize: 15, color: C.text, minHeight: 70, textAlignVertical: "top" },
  bottomBar: { padding: SP.lg, backgroundColor: C.bg, borderTopWidth: 1, borderColor: C.border },
  actionBtn: { backgroundColor: C.accent, paddingVertical: 16, borderRadius: 999, alignItems: "center" },
  actionText: { color: "#fff", fontSize: 16, fontWeight: "800" },
});
