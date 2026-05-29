import { useCallback, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth, apiFetch } from "@/src/contexts/AuthContext";
import { C, R, SP } from "@/src/theme";

export default function Profile() {
  const { user, signOut, token, refresh } = useAuth();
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
          <View style={s.avatar}><Text style={s.avatarTxt}>{user.name.charAt(0).toUpperCase()}</Text></View>
          <Text style={s.name}>{user.name}</Text>
          <Text style={s.email}>{user.email}</Text>
          <View style={s.rating}>
            <Ionicons name="star" size={16} color={C.orange} />
            <Text style={s.ratingText}>{user.rating_avg.toFixed(1)} · {user.rating_count} reviews</Text>
          </View>
        </View>

        <View style={s.walletCard}>
          <Text style={s.walletLabel}>WALLET BALANCE</Text>
          <Text style={s.walletAmt}>${user.wallet_balance.toFixed(2)}</Text>
          <TouchableOpacity testID="open-wallet-btn" style={s.walletBtn} onPress={() => router.push("/wallet")}>
            <Text style={s.walletBtnText}>Manage wallet</Text>
            <Ionicons name="arrow-forward" size={16} color="#fff" />
          </TouchableOpacity>
        </View>

        <View style={s.statsRow}>
          <TouchableOpacity testID="friends-btn" style={s.stat} onPress={() => router.push("/friends")}>
            <Ionicons name="people" size={22} color={C.accent} />
            <Text style={s.statNum}>{friendsCount}</Text>
            <Text style={s.statLabel}>Friends</Text>
          </TouchableOpacity>
          <View style={s.stat}>
            <Ionicons name="star" size={22} color={C.orange} />
            <Text style={s.statNum}>{user.rating_avg.toFixed(1)}</Text>
            <Text style={s.statLabel}>Rating</Text>
          </View>
          <View style={s.stat}>
            <Ionicons name="checkmark-circle" size={22} color={C.green} />
            <Text style={s.statNum}>{user.rating_count}</Text>
            <Text style={s.statLabel}>Jobs</Text>
          </View>
        </View>

        <Text style={s.sectionTitle}>Recent reviews</Text>
        {ratings.length === 0 ? (
          <Text style={s.empty}>No reviews yet.</Text>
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

        <TouchableOpacity testID="signout-btn" style={s.signOutBtn} onPress={() => {
          Alert.alert("Sign out", "Are you sure?", [
            { text: "Cancel", style: "cancel" },
            { text: "Sign out", style: "destructive", onPress: async () => { await signOut(); router.replace("/sign-in"); } },
          ]);
        }}>
          <Text style={s.signOutText}>Sign out</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  hero: { alignItems: "center", paddingTop: SP.lg, paddingBottom: SP.xl },
  avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: C.accent, alignItems: "center", justifyContent: "center" },
  avatarTxt: { color: "#fff", fontSize: 32, fontWeight: "900" },
  name: { fontSize: 24, fontWeight: "900", color: C.text, marginTop: SP.md },
  email: { fontSize: 14, color: C.textSub, marginTop: 2 },
  rating: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: SP.sm },
  ratingText: { fontSize: 13, color: C.textSub, fontWeight: "700" },
  walletCard: { backgroundColor: C.cardDark, borderRadius: R.xl, padding: SP.lg, marginBottom: SP.lg },
  walletLabel: { color: "rgba(255,255,255,0.6)", fontSize: 11, fontWeight: "900", letterSpacing: 2 },
  walletAmt: { color: "#fff", fontSize: 40, fontWeight: "900", marginTop: SP.sm },
  walletBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, backgroundColor: "rgba(255,255,255,0.1)", paddingVertical: 12, borderRadius: R.pill, marginTop: SP.md },
  walletBtnText: { color: "#fff", fontWeight: "800" },
  statsRow: { flexDirection: "row", gap: SP.md, marginBottom: SP.lg },
  stat: { flex: 1, backgroundColor: C.bgSoft, borderRadius: R.lg, padding: SP.md, alignItems: "center", gap: 4 },
  statNum: { fontSize: 22, fontWeight: "900", color: C.text },
  statLabel: { fontSize: 11, fontWeight: "700", color: C.textSub, letterSpacing: 1 },
  sectionTitle: { fontSize: 11, fontWeight: "900", color: C.textSub, letterSpacing: 2, marginTop: SP.lg, marginBottom: SP.md },
  empty: { color: C.textSub, fontSize: 14, textAlign: "center", paddingVertical: SP.md },
  reviewCard: { backgroundColor: C.bgSoft, borderRadius: R.lg, padding: SP.md, marginBottom: SP.sm, gap: 4 },
  reviewer: { fontWeight: "800", color: C.text },
  reviewText: { color: C.textSub, fontSize: 14 },
  signOutBtn: { borderWidth: 1, borderColor: C.red, borderRadius: R.pill, paddingVertical: 14, alignItems: "center", marginTop: SP.xl },
  signOutText: { color: C.red, fontWeight: "800", fontSize: 16 },
});
