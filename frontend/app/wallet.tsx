import { useEffect, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth, apiFetch } from "@/src/contexts/AuthContext";
import { C, R, SP } from "@/src/theme";

export default function Wallet() {
  const { token, user, refresh } = useAuth();
  const router = useRouter();
  const [txns, setTxns] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);

  async function load() {
    try { const w = await apiFetch(token, "/wallet"); setTxns(w.transactions); } catch {}
  }
  useEffect(() => { load(); }, []);

  async function topup(amt: number) {
    setBusy(true);
    try { await apiFetch(token, `/wallet/topup?amount=${amt}`, { method: "POST" }); await refresh(); await load(); }
    catch (e: any) { Alert.alert("Fel", e.message); } finally { setBusy(false); }
  }

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={s.iconBtn}><Ionicons name="chevron-back" size={22} color={C.text} /></TouchableOpacity>
        <Text style={s.title}>Plånbok</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: SP.lg }}>
        <View style={s.card}>
          <Text style={s.label}>SIMULERAT SALDO</Text>
          <Text style={s.amount}>{user?.wallet_balance.toFixed(2) || "0.00"} kr</Text>
        </View>

        <Text style={s.section}>SNABB INSÄTTNING</Text>
        <View style={{ flexDirection: "row", gap: SP.sm }}>
          {[100, 500, 1000].map(amt => (
            <TouchableOpacity key={amt} testID={`topup-${amt}`} style={s.topupBtn} onPress={() => topup(amt)} disabled={busy}>
              <Text style={s.topupText}>+{amt} kr</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={s.section}>TRANSAKTIONER</Text>
        {txns.length === 0 ? <Text style={s.empty}>Inga transaktioner än.</Text> : txns.map(t => (
          <View key={t.id} style={s.txn}>
            <View>
              <Text style={s.txnType}>{(t.type || "").toUpperCase()}</Text>
              <Text style={s.txnDate}>{new Date(t.created_at).toLocaleDateString("sv-SE")}</Text>
            </View>
            <Text style={[s.txnAmt, { color: t.amount > 0 ? C.green : C.text }]}>{t.amount > 0 ? "+" : ""}{t.amount.toFixed(2)} kr</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: SP.lg, paddingVertical: SP.md, borderBottomWidth: 1, borderColor: C.border },
  iconBtn: { padding: 8, backgroundColor: C.bgSoft, borderRadius: 999 },
  title: { fontSize: 17, fontWeight: "800", color: C.text },
  card: { backgroundColor: C.cardDark, padding: SP.xl, borderRadius: R.xl },
  label: { color: "rgba(255,255,255,0.6)", fontSize: 11, fontWeight: "900", letterSpacing: 2 },
  amount: { color: "#fff", fontSize: 42, fontWeight: "900", marginTop: SP.sm },
  section: { fontSize: 11, fontWeight: "900", color: C.textSub, letterSpacing: 2, marginTop: SP.xl, marginBottom: SP.sm },
  topupBtn: { flex: 1, backgroundColor: C.bgSoft, paddingVertical: 14, borderRadius: R.md, alignItems: "center" },
  topupText: { fontWeight: "900", color: C.text, fontSize: 15 },
  empty: { color: C.textSub, textAlign: "center", marginTop: SP.lg },
  txn: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: SP.md, borderBottomWidth: 1, borderColor: C.border },
  txnType: { fontWeight: "800", color: C.text, fontSize: 14 },
  txnDate: { color: C.textSub, fontSize: 11, marginTop: 2 },
  txnAmt: { fontSize: 18, fontWeight: "900" },
});
