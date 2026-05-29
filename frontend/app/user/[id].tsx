import { useEffect, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator, Image, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth, apiFetch } from "@/src/contexts/AuthContext";
import { C, R, SP } from "@/src/theme";

export default function UserDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { token, user } = useAuth();
  const router = useRouter();
  const [profile, setProfile] = useState<any>(null);
  const [ratings, setRatings] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const u = await apiFetch(token, `/users/${id}`);
        setProfile(u);
        const r = await apiFetch(token, `/ratings/${id}`);
        setRatings(r);
      } catch {}
    })();
  }, [id]);

  async function report() {
    Alert.alert("Anmäl användare", "Vill du anmäla denna användare för oseriöst beteende?", [
      { text: "Avbryt", style: "cancel" },
      { text: "Anmäl", style: "destructive", onPress: async () => {
        try { await apiFetch(token, "/reports", { method: "POST", body: JSON.stringify({ target_type: "user", target_id: id, reason: "Användaranmälan" }) }); Alert.alert("Tack", "Anmälan är skickad."); }
        catch (e: any) { Alert.alert("Fel", e.message); }
      }},
    ]);
  }

  if (!profile) return <View style={s.center}><ActivityIndicator color={C.accent} /></View>;

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.topbar}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={s.iconBtn}><Ionicons name="chevron-back" size={22} color={C.text} /></TouchableOpacity>
        <Text style={s.topTitle}>Profil</Text>
        {profile.id !== user?.id ? (
          <TouchableOpacity testID="report-user-btn" onPress={report} style={s.iconBtn}><Ionicons name="flag-outline" size={20} color={C.red} /></TouchableOpacity>
        ) : <View style={{ width: 40 }} />}
      </View>
      <ScrollView contentContainerStyle={{ padding: SP.lg }}>
        <View style={s.hero}>
          {profile.avatar_b64 ? (
            <Image source={{ uri: profile.avatar_b64 }} style={s.avatar} />
          ) : (
            <View style={[s.avatar, s.avatarFb]}><Text style={s.avatarTxt}>{profile.name.charAt(0).toUpperCase()}</Text></View>
          )}
          <Text style={s.name}>{profile.name}</Text>
          <Text style={s.username}>@{profile.username}</Text>
          <View style={s.rating}>
            <Ionicons name="star" size={16} color={C.orange} />
            <Text style={s.ratingText}>{profile.rating_avg.toFixed(1)} · {profile.rating_count} omdömen</Text>
          </View>
          <View style={s.metaRow}>
            <View style={s.metaItem}><Ionicons name="calendar-outline" size={14} color={C.textSub} /><Text style={s.metaText}>{profile.age} år</Text></View>
            {profile.gender ? <View style={s.metaItem}><Ionicons name="person-outline" size={14} color={C.textSub} /><Text style={s.metaText}>{capitalize(profile.gender)}</Text></View> : null}
            {profile.has_vehicle ? <View style={s.metaItem}><Ionicons name="car-outline" size={14} color={C.green} /><Text style={[s.metaText, { color: C.green }]}>Har fordon</Text></View> : null}
          </View>
        </View>

        {profile.bio ? (<>
          <Text style={s.section}>OM</Text>
          <Text style={s.bio}>{profile.bio}</Text>
        </>) : null}

        {profile.has_vehicle && profile.vehicle_info ? (<>
          <Text style={s.section}>FORDON</Text>
          <Text style={s.bio}>{profile.vehicle_info}</Text>
        </>) : null}

        <Text style={s.section}>OMDÖMEN ({ratings.length})</Text>
        {ratings.length === 0 ? <Text style={s.empty}>Inga omdömen än.</Text> : ratings.map((r: any) => (
          <View key={r.id} style={s.review}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={s.reviewer}>{r.from_name}</Text>
              <View style={{ flexDirection: "row" }}>{Array.from({ length: r.rating }).map((_, i) => <Ionicons key={i} name="star" size={12} color={C.orange} />)}</View>
            </View>
            {r.review ? <Text style={s.reviewText}>{r.review}</Text> : null}
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

function capitalize(s: string) { return s.charAt(0).toUpperCase() + s.slice(1); }

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  center: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: C.bg },
  topbar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: SP.lg, paddingVertical: SP.md, borderBottomWidth: 1, borderColor: C.border },
  iconBtn: { padding: 8, backgroundColor: C.bgSoft, borderRadius: 999 },
  topTitle: { fontSize: 16, fontWeight: "800", color: C.text },
  hero: { alignItems: "center", paddingVertical: SP.lg },
  avatar: { width: 96, height: 96, borderRadius: 48 },
  avatarFb: { backgroundColor: C.accent, alignItems: "center", justifyContent: "center" },
  avatarTxt: { color: "#fff", fontSize: 36, fontWeight: "900" },
  name: { fontSize: 22, fontWeight: "900", color: C.text, marginTop: SP.md },
  username: { fontSize: 14, color: C.textSub },
  rating: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: SP.sm },
  ratingText: { fontSize: 13, color: C.textSub, fontWeight: "700" },
  metaRow: { flexDirection: "row", gap: SP.md, marginTop: SP.sm, flexWrap: "wrap", justifyContent: "center" },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { fontSize: 13, color: C.textSub, fontWeight: "600" },
  section: { fontSize: 11, fontWeight: "900", color: C.textSub, letterSpacing: 2, marginTop: SP.lg, marginBottom: SP.sm },
  bio: { fontSize: 15, color: C.text, lineHeight: 22 },
  empty: { color: C.textSub, textAlign: "center", paddingVertical: SP.md },
  review: { backgroundColor: C.bgSoft, borderRadius: R.lg, padding: SP.md, marginBottom: SP.sm, gap: 4 },
  reviewer: { fontWeight: "800", color: C.text },
  reviewText: { color: C.textSub, fontSize: 14 },
});
