import { useCallback, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert, Image } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth, apiFetch } from "@/src/contexts/AuthContext";
import { useTheme } from "@/src/theme";
import { C, R, SP } from "@/src/theme";

export default function Profile() {
  const { user, signOut, token, refresh } = useAuth();
  const { mode, toggle } = useTheme();
  const router = useRouter();
  const [ratings, setRatings] = useState<any[]>([]);
  const [friendsCount, setFriendsCount] = useState(0);

  const load = useCallback(async () => {
    if (!user || !token) return;
    await refresh();
    try { setRatings(await apiFetch(token, `/ratings/${user.id}`)); } catch {}
    try { const f = await apiFetch(token, `/friends`); setFriendsCount(f.friends.length); } catch {}
  }, [user, token]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  if (!user) return null;

  return (
    <SafeAreaView style={s.safe}>
      <ScrollView contentContainerStyle={{ padding: SP.lg, paddingBottom: 100 }}>
        <View style={s.hero}>
          {user.avatar_b64 ? (
            <Image source={{ uri: user.avatar_b64 }} style={s.avatar} />
          ) : (
            <View style={[s.avatar, s.avatarFallback]}><Text style={s.avatarTxt}>{user.name.charAt(0).toUpperCase()}</Text></View>
          )}
          <Text style={s.name}>{user.name}</Text>
          <Text style={s.username}>@{user.username}</Text>
          <View style={s.metaRow}>
            <View style={s.metaItem}><Ionicons name="calendar-outline" size={14} color={C.textSub} /><Text style={s.metaText}>{user.age} år</Text></View>
            {user.gender ? <View style={s.metaItem}><Ionicons name="person-outline" size={14} color={C.textSub} /><Text style={s.metaText}>{capitalize(user.gender)}</Text></View> : null}
            {user.has_vehicle ? <View style={s.metaItem}><Ionicons name="car-outline" size={14} color={C.green} /><Text style={[s.metaText, { color: C.green }]}>Fordon</Text></View> : null}
          </View>
          <View style={s.rating}>
            <Ionicons name="star" size={16} color={C.orange} />
            <Text style={s.ratingText}>{user.rating_avg.toFixed(1)} · {user.rating_count} omdömen</Text>
          </View>
          <TouchableOpacity testID="edit-profile" style={s.editBtn} onPress={() => router.push("/edit-profile")}>
            <Ionicons name="pencil" size={14} color={C.text} />
            <Text style={s.editText}>Redigera profil</Text>
          </TouchableOpacity>
        </View>

        <View style={s.walletCard}>
          <Text style={s.walletLabel}>SALDO I PLÅNBOK</Text>
          <Text style={s.walletAmt}>{user.wallet_balance.toFixed(2)} kr</Text>
          <TouchableOpacity testID="open-wallet-btn" style={s.walletBtn} onPress={() => router.push("/wallet")}>
            <Text style={s.walletBtnText}>Hantera plånbok</Text>
            <Ionicons name="arrow-forward" size={16} color="#fff" />
          </TouchableOpacity>
        </View>

        <View style={s.statsRow}>
          <TouchableOpacity testID="friends-btn" style={s.stat} onPress={() => router.push("/friends")}>
            <Ionicons name="people" size={22} color={C.accent} />
            <Text style={s.statNum}>{friendsCount}</Text>
            <Text style={s.statLabel}>Vänner</Text>
          </TouchableOpacity>
          <View style={s.stat}>
            <Ionicons name="star" size={22} color={C.orange} />
            <Text style={s.statNum}>{user.rating_avg.toFixed(1)}</Text>
            <Text style={s.statLabel}>Betyg</Text>
          </View>
          <View style={s.stat}>
            <Ionicons name="checkmark-circle" size={22} color={C.green} />
            <Text style={s.statNum}>{user.rating_count}</Text>
            <Text style={s.statLabel}>Jobb</Text>
          </View>
        </View>

        {user.has_vehicle && user.vehicle_info ? (
          <View style={s.vehicleCard}>
            <Ionicons name="car-sport" size={20} color={C.accent} />
            <Text style={s.vehicleText}>{user.vehicle_info}</Text>
          </View>
        ) : null}

        <Text style={s.sectionTitle}>SENASTE OMDÖMEN</Text>
        {ratings.length === 0 ? (
          <Text style={s.empty}>Inga omdömen än.</Text>
        ) : ratings.slice(0, 5).map((r: any) => (
          <View key={r.id} style={s.reviewCard}>
            <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
              <Text style={s.reviewer}>{r.from_name}</Text>
              <View style={{ flexDirection: "row" }}>
                {Array.from({ length: r.rating }).map((_, i) => <Ionicons key={i} name="star" size={12} color={C.orange} />)}
              </View>
            </View>
            {r.review ? <Text style={s.reviewText}>{r.review}</Text> : null}
          </View>
        ))}

        <TouchableOpacity testID="theme-toggle" style={s.settingRow} onPress={toggle}>
          <Ionicons name={mode === "dark" ? "moon" : "sunny"} size={22} color={mode === "dark" ? "#FFD700" : C.orange} />
          <View style={{ flex: 1 }}>
            <Text style={s.settingTitle}>{mode === "dark" ? "Mörkt läge på" : "Mörkt läge av"}</Text>
            <Text style={s.settingDesc}>Tryck för att byta tema</Text>
          </View>
          <View style={[s.toggleSwitch, mode === "dark" && s.toggleSwitchOn]}>
            <View style={[s.toggleKnob, mode === "dark" && s.toggleKnobOn]} />
          </View>
        </TouchableOpacity>

        <TouchableOpacity testID="signout-btn" style={s.signOutBtn} onPress={() => {
          Alert.alert("Logga ut", "Är du säker?", [
            { text: "Avbryt", style: "cancel" },
            { text: "Logga ut", style: "destructive", onPress: async () => { await signOut(); router.replace("/sign-in"); } },
          ]);
        }}>
          <Text style={s.signOutText}>Logga ut</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

function capitalize(s: string) { return s.charAt(0).toUpperCase() + s.slice(1); }

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  hero: { alignItems: "center", paddingTop: SP.lg, paddingBottom: SP.xl },
  avatar: { width: 90, height: 90, borderRadius: 45 },
  avatarFallback: { backgroundColor: C.accent, alignItems: "center", justifyContent: "center" },
  avatarTxt: { color: "#fff", fontSize: 36, fontWeight: "900" },
  name: { fontSize: 24, fontWeight: "900", color: C.text, marginTop: SP.md },
  username: { fontSize: 14, color: C.textSub, marginTop: 2 },
  metaRow: { flexDirection: "row", gap: SP.md, marginTop: SP.sm, flexWrap: "wrap", justifyContent: "center" },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  metaText: { fontSize: 13, color: C.textSub, fontWeight: "600" },
  rating: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: SP.sm },
  ratingText: { fontSize: 13, color: C.textSub, fontWeight: "700" },
  editBtn: { flexDirection: "row", alignItems: "center", gap: 6, backgroundColor: C.bgSoft, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, marginTop: SP.md },
  editText: { fontSize: 13, fontWeight: "700", color: C.text },
  walletCard: { backgroundColor: C.cardDark, borderRadius: R.xl, padding: SP.lg, marginBottom: SP.lg },
  walletLabel: { color: "rgba(255,255,255,0.6)", fontSize: 11, fontWeight: "900", letterSpacing: 2 },
  walletAmt: { color: "#fff", fontSize: 38, fontWeight: "900", marginTop: SP.sm },
  walletBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: "rgba(255,255,255,0.1)", paddingVertical: 12, borderRadius: R.pill, marginTop: SP.md },
  walletBtnText: { color: "#fff", fontWeight: "800" },
  statsRow: { flexDirection: "row", gap: SP.md, marginBottom: SP.lg },
  stat: { flex: 1, backgroundColor: C.bgSoft, borderRadius: R.lg, padding: SP.md, alignItems: "center", gap: 4 },
  statNum: { fontSize: 22, fontWeight: "900", color: C.text },
  statLabel: { fontSize: 11, fontWeight: "700", color: C.textSub, letterSpacing: 1 },
  vehicleCard: { flexDirection: "row", alignItems: "center", gap: SP.md, backgroundColor: C.bgSoft, borderRadius: R.lg, padding: SP.md, marginBottom: SP.lg },
  vehicleText: { fontSize: 14, fontWeight: "600", color: C.text, flex: 1 },
  sectionTitle: { fontSize: 11, fontWeight: "900", color: C.textSub, letterSpacing: 2, marginTop: SP.lg, marginBottom: SP.md },
  settingRow: { flexDirection: "row", alignItems: "center", gap: SP.md, padding: SP.md, backgroundColor: C.bgSoft, borderRadius: R.lg, marginBottom: SP.sm },
  settingTitle: { fontWeight: "800", color: C.text, fontSize: 15 },
  settingDesc: { fontSize: 12, color: C.textSub, marginTop: 2 },
  toggleSwitch: { width: 48, height: 28, borderRadius: 14, backgroundColor: C.border, padding: 2, justifyContent: "center" },
  toggleSwitchOn: { backgroundColor: C.accent },
  toggleKnob: { width: 24, height: 24, borderRadius: 12, backgroundColor: "#fff" },
  toggleKnobOn: { alignSelf: "flex-end" },
  empty: { color: C.textSub, fontSize: 14, textAlign: "center", paddingVertical: SP.md },
  reviewCard: { backgroundColor: C.bgSoft, borderRadius: R.lg, padding: SP.md, marginBottom: SP.sm, gap: 4 },
  reviewer: { fontWeight: "800", color: C.text },
  reviewText: { color: C.textSub, fontSize: 14 },
  signOutBtn: { borderWidth: 1, borderColor: C.red, borderRadius: R.pill, paddingVertical: 14, alignItems: "center", marginTop: SP.xl },
  signOutText: { color: C.red, fontWeight: "800", fontSize: 16 },
  settingRow: { flexDirection: "row", alignItems: "center", gap: SP.md, padding: SP.md, backgroundColor: C.bgSoft, borderRadius: R.lg, marginTop: SP.xl },
  settingTitle: { fontWeight: "800", color: C.text, fontSize: 15 },
  settingDesc: { fontSize: 12, color: C.textSub, marginTop: 2 },
  toggleSwitch: { width: 48, height: 28, borderRadius: 14, backgroundColor: C.border, padding: 2, justifyContent: "center" },
  toggleSwitchOn: { backgroundColor: C.accent },
  toggleKnob: { width: 24, height: 24, borderRadius: 12, backgroundColor: "#fff" },
  toggleKnobOn: { alignSelf: "flex-end" },
});
