import { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Alert } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { useAuth, apiFetch } from "@/src/contexts/AuthContext";
import { C, R, SP } from "@/src/theme";

const CATS = ["delivery", "cleaning", "moving", "tech", "tutoring", "general"];

export default function PostJob() {
  const { token } = useAuth();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [pay, setPay] = useState("");
  const [cat, setCat] = useState("general");
  const [loc, setLoc] = useState("");
  const [lat, setLat] = useState("37.7749");
  const [lng, setLng] = useState("-122.4194");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!title || !desc || !pay || !loc) { Alert.alert("Missing", "Fill all fields"); return; }
    setBusy(true);
    try {
      const j = await apiFetch(token, "/jobs", {
        method: "POST",
        body: JSON.stringify({ title, description: desc, pay: parseFloat(pay), category: cat, location_name: loc, lat: parseFloat(lat) || 0, lng: parseFloat(lng) || 0 }),
      });
      setTitle(""); setDesc(""); setPay(""); setLoc("");
      router.push(`/job/${j.id}`);
    } catch (e: any) { Alert.alert("Error", e.message); } finally { setBusy(false); }
  }

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: SP.lg, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
          <Text style={s.h1}>Post a gig</Text>
          <Text style={s.sub}>What do you need done?</Text>

          <Text style={s.label}>Title</Text>
          <TextInput testID="title-input" style={s.input} value={title} onChangeText={setTitle} placeholder="e.g. Help me move a couch" placeholderTextColor={C.textSub} />

          <Text style={s.label}>Description</Text>
          <TextInput testID="desc-input" style={[s.input, { height: 100 }]} multiline value={desc} onChangeText={setDesc} placeholder="Describe the work, time, requirements..." placeholderTextColor={C.textSub} />

          <Text style={s.label}>Pay (USD)</Text>
          <TextInput testID="pay-input" style={s.input} value={pay} onChangeText={setPay} placeholder="50" placeholderTextColor={C.textSub} keyboardType="numeric" />

          <Text style={s.label}>Category</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: SP.sm, paddingVertical: SP.sm }}>
            {CATS.map(c => (
              <TouchableOpacity key={c} testID={`postcat-${c}`} onPress={() => setCat(c)} style={[s.chip, cat === c && s.chipActive]}>
                <Text style={[s.chipText, cat === c && s.chipTextActive]}>{c.toUpperCase()}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <Text style={s.label}>Location name</Text>
          <TextInput testID="loc-input" style={s.input} value={loc} onChangeText={setLoc} placeholder="e.g. Mission District, SF" placeholderTextColor={C.textSub} />

          <View style={{ flexDirection: "row", gap: SP.md }}>
            <View style={{ flex: 1 }}>
              <Text style={s.label}>Latitude</Text>
              <TextInput testID="lat-input" style={s.input} value={lat} onChangeText={setLat} keyboardType="numeric" placeholderTextColor={C.textSub} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.label}>Longitude</Text>
              <TextInput testID="lng-input" style={s.input} value={lng} onChangeText={setLng} keyboardType="numeric" placeholderTextColor={C.textSub} />
            </View>
          </View>

          <TouchableOpacity testID="post-job-btn" style={s.btn} onPress={submit} disabled={busy}>
            <Text style={s.btnText}>{busy ? "Posting..." : "Post gig"}</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  h1: { fontSize: 30, fontWeight: "900", color: C.text, letterSpacing: -0.5 },
  sub: { color: C.textSub, fontSize: 15, marginTop: 4, marginBottom: SP.lg },
  label: { fontSize: 11, fontWeight: "900", color: C.textSub, letterSpacing: 1.5, marginTop: SP.lg, marginBottom: SP.sm },
  input: { backgroundColor: C.bgSoft, borderRadius: R.md, padding: 14, fontSize: 16, color: C.text },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: R.pill, borderWidth: 1, borderColor: C.border },
  chipActive: { backgroundColor: C.text, borderColor: C.text },
  chipText: { fontSize: 11, fontWeight: "800", color: C.textSub, letterSpacing: 1 },
  chipTextActive: { color: "#fff" },
  btn: { backgroundColor: C.accent, paddingVertical: 16, borderRadius: R.pill, alignItems: "center", marginTop: SP.xl },
  btnText: { color: "#fff", fontWeight: "800", fontSize: 16 },
});
