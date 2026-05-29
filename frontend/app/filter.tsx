import { useState, useEffect, useCallback } from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, TextInput } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { C, R, SP } from "@/src/theme";
import { CATEGORIES } from "@/src/categories";
import { storage } from "@/src/utils/storage";
import { loadFilters, DEFAULT_FILTERS, type Filters } from "@/src/filters";

export default function FilterScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ from?: string }>();
  const [f, setF] = useState<Filters>(DEFAULT_FILTERS);

  useEffect(() => { loadFilters().then(setF); }, []);

  async function save() {
    await storage.setItem("jobFilters", f);
    router.back();
  }
  async function reset() {
    setF({ ...DEFAULT_FILTERS });
  }

  const sortOpts: { id: Filters["sort"]; label: string; icon: string }[] = [
    { id: "newest", label: "Nyaste först", icon: "time-outline" },
    { id: "price_desc", label: "Högsta pris först", icon: "trending-down" },
    { id: "price_asc", label: "Lägsta pris först", icon: "trending-up" },
  ];

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={s.iconBtn}><Ionicons name="close" size={22} color={C.text} /></TouchableOpacity>
        <Text style={s.title}>Filtrera & sortera</Text>
        <TouchableOpacity testID="reset-btn" onPress={reset}><Text style={s.reset}>Nollställ</Text></TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={{ padding: SP.lg, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
        <Text style={s.section}>SORTERA</Text>
        {sortOpts.map(o => (
          <TouchableOpacity key={o.id} testID={`sort-${o.id}`} style={[s.row, f.sort === o.id && s.rowActive]} onPress={() => setF({ ...f, sort: o.id })}>
            <Ionicons name={o.icon as any} size={20} color={f.sort === o.id ? "#fff" : C.text} />
            <Text style={[s.rowText, f.sort === o.id && { color: "#fff" }]}>{o.label}</Text>
            {f.sort === o.id ? <Ionicons name="checkmark" size={20} color="#fff" /> : null}
          </TouchableOpacity>
        ))}

        <Text style={s.section}>KATEGORI</Text>
        <View style={s.chipGrid}>
          <TouchableOpacity testID="cat-all" onPress={() => setF({ ...f, category: "all" })} style={[s.chip, f.category === "all" && s.chipActive]}>
            <Text style={[s.chipText, f.category === "all" && s.chipTextActive]}>Alla</Text>
          </TouchableOpacity>
          {CATEGORIES.map(c => (
            <TouchableOpacity key={c.id} testID={`cat-${c.id}`} onPress={() => setF({ ...f, category: c.id })} style={[s.chip, f.category === c.id && s.chipActive]}>
              <Ionicons name={c.icon as any} size={14} color={f.category === c.id ? "#fff" : C.text} />
              <Text style={[s.chipText, f.category === c.id && s.chipTextActive]}>{c.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={s.section}>LÄGSTA PRIS (KR)</Text>
        <TextInput testID="minpay-input" style={s.input} value={String(f.minPay || "")} onChangeText={t => setF({ ...f, minPay: parseInt(t || "0", 10) || 0 })} keyboardType="numeric" placeholder="t.ex. 200" placeholderTextColor={C.textSub} />
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: SP.sm, marginTop: SP.sm }}>
          {[0, 100, 200, 500, 1000].map(v => (
            <TouchableOpacity key={v} testID={`quickprice-${v}`} onPress={() => setF({ ...f, minPay: v })} style={[s.quickPrice, f.minPay === v && s.quickPriceActive]}>
              <Text style={[s.quickPriceText, f.minPay === v && { color: "#fff" }]}>{v === 0 ? "Alla" : `${v}+ kr`}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={s.section}>PLATS (STAD)</Text>
        <TextInput testID="loc-input" style={s.input} value={f.location} onChangeText={t => setF({ ...f, location: t })} placeholder="t.ex. Stockholm, Göteborg, Malmö" placeholderTextColor={C.textSub} />

        <TouchableOpacity testID="premium-only" onPress={() => setF({ ...f, premiumOnly: !f.premiumOnly })} style={[s.premBox, f.premiumOnly && s.premBoxActive]}>
          <Ionicons name="flash" size={20} color={f.premiumOnly ? "#000" : "#B7791F"} />
          <Text style={[s.premText, f.premiumOnly && { color: "#000" }]}>Endast premium-jobb</Text>
          <View style={[s.check, f.premiumOnly && { backgroundColor: "#000" }]}>
            {f.premiumOnly ? <Ionicons name="checkmark" size={14} color="#FFD700" /> : null}
          </View>
        </TouchableOpacity>
      </ScrollView>

      <View style={s.bottom}>
        <TouchableOpacity testID="apply-btn" style={s.applyBtn} onPress={save}>
          <Text style={s.applyText}>Visa resultat</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: SP.lg, paddingVertical: SP.md, borderBottomWidth: 1, borderColor: C.border },
  iconBtn: { padding: 8, backgroundColor: C.bgSoft, borderRadius: 999 },
  title: { fontSize: 17, fontWeight: "800", color: C.text },
  reset: { color: C.accent, fontWeight: "800" },
  section: { fontSize: 11, fontWeight: "900", color: C.textSub, letterSpacing: 2, marginTop: SP.lg, marginBottom: SP.sm },
  row: { flexDirection: "row", alignItems: "center", gap: SP.md, padding: SP.md, backgroundColor: C.bgSoft, borderRadius: R.md, marginBottom: SP.sm },
  rowActive: { backgroundColor: C.text },
  rowText: { flex: 1, fontWeight: "700", color: C.text, fontSize: 15 },
  chipGrid: { flexDirection: "row", flexWrap: "wrap", gap: SP.sm },
  chip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 10, borderRadius: R.pill, borderWidth: 1, borderColor: C.border, backgroundColor: C.bg },
  chipActive: { backgroundColor: C.text, borderColor: C.text },
  chipText: { fontWeight: "700", color: C.text, fontSize: 13 },
  chipTextActive: { color: "#fff" },
  input: { backgroundColor: C.bgSoft, borderRadius: R.md, padding: 14, fontSize: 16, color: C.text },
  quickPrice: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: R.pill, borderWidth: 1, borderColor: C.border, backgroundColor: C.bg },
  quickPriceActive: { backgroundColor: C.accent, borderColor: C.accent },
  quickPriceText: { fontWeight: "800", color: C.text, fontSize: 13 },
  premBox: { flexDirection: "row", alignItems: "center", gap: SP.md, padding: SP.md, borderRadius: R.lg, borderWidth: 2, borderColor: "#FFD700", backgroundColor: "#FFFBEB", marginTop: SP.lg },
  premBoxActive: { backgroundColor: "#FFD700" },
  premText: { flex: 1, fontWeight: "800", color: "#B7791F" },
  check: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, borderColor: "#B7791F", alignItems: "center", justifyContent: "center" },
  bottom: { padding: SP.lg, borderTopWidth: 1, borderColor: C.border, backgroundColor: C.bg },
  applyBtn: { backgroundColor: C.accent, paddingVertical: 16, borderRadius: 999, alignItems: "center" },
  applyText: { color: "#fff", fontWeight: "800", fontSize: 16 },
});
