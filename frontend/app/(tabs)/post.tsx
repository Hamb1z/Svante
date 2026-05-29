import { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Alert, Image } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth, apiFetch } from "@/src/contexts/AuthContext";
import { C, R, SP } from "@/src/theme";
import { CATEGORIES } from "@/src/categories";
import { pickImageBase64 } from "@/src/utils/imagePicker";

export default function PostJob() {
  const { token } = useAuth();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [pay, setPay] = useState("");
  const [cat, setCat] = useState("ovrigt");
  const [loc, setLoc] = useState("");
  const [lat, setLat] = useState("59.3293");
  const [lng, setLng] = useState("18.0686");
  const [time, setTime] = useState("");
  const [imageB64, setImageB64] = useState<string>("");
  const [premium, setPremium] = useState(false);
  const [busy, setBusy] = useState(false);

  async function pickImage() {
    const img = await pickImageBase64();
    if (img) setImageB64(img);
    else Alert.alert("Bild", "Kunde inte hämta bild. Kontrollera behörighet i inställningar.");
  }

  async function submit() {
    if (!title || !desc || !pay || !loc || !time) { Alert.alert("Saknas", "Fyll i alla fält"); return; }
    setBusy(true);
    try {
      const j = await apiFetch(token, "/jobs", {
        method: "POST",
        body: JSON.stringify({
          title, description: desc, pay: parseFloat(pay), category: cat, location_name: loc,
          lat: parseFloat(lat) || 0, lng: parseFloat(lng) || 0,
          estimated_time: time, image_b64: imageB64, is_premium: premium,
        }),
      });
      setTitle(""); setDesc(""); setPay(""); setLoc(""); setTime(""); setImageB64(""); setPremium(false);
      router.push(`/job/${j.id}`);
    } catch (e: any) { Alert.alert("Fel", e.message); } finally { setBusy(false); }
  }

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: SP.lg, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
          <Text style={s.h1}>Lägg upp ett jobb</Text>
          <Text style={s.sub}>Beskriv vad du behöver hjälp med</Text>

          <TouchableOpacity testID="image-picker" style={s.imageBox} onPress={pickImage}>
            {imageB64 ? (
              <Image source={{ uri: imageB64 }} style={s.image} />
            ) : (
              <>
                <Ionicons name="camera-outline" size={32} color={C.textSub} />
                <Text style={s.imageHint}>Lägg till bild på jobbet</Text>
                <Text style={s.imageSub}>(valfritt men rekommenderat)</Text>
              </>
            )}
          </TouchableOpacity>

          <Text style={s.label}>TITEL</Text>
          <TextInput testID="title-input" style={s.input} value={title} onChangeText={setTitle} placeholder="t.ex. Behöver hjälp med flytt" placeholderTextColor={C.textSub} />

          <Text style={s.label}>BESKRIVNING</Text>
          <TextInput testID="desc-input" style={[s.input, { height: 100, textAlignVertical: "top" }]} multiline value={desc} onChangeText={setDesc} placeholder="Beskriv arbetet, vad som krävs, tid och plats..." placeholderTextColor={C.textSub} />

          <Text style={s.label}>KATEGORI</Text>
          <View style={s.catGrid}>
            {CATEGORIES.map(c => (
              <TouchableOpacity key={c.id} testID={`postcat-${c.id}`} onPress={() => setCat(c.id)}
                style={[s.catBtn, cat === c.id && s.catActive]}>
                <Ionicons name={c.icon as any} size={20} color={cat === c.id ? "#fff" : C.text} />
                <Text style={[s.catText, cat === c.id && s.catTextActive]}>{c.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={s.label}>PRIS / BUDGET (KR)</Text>
          <TextInput testID="pay-input" style={s.input} value={pay} onChangeText={setPay} placeholder="500" placeholderTextColor={C.textSub} keyboardType="numeric" />

          <Text style={s.label}>BERÄKNAD TID</Text>
          <TextInput testID="time-input" style={s.input} value={time} onChangeText={setTime} placeholder="t.ex. ca 2 timmar" placeholderTextColor={C.textSub} />

          <TouchableOpacity testID="premium-toggle" style={[s.premiumBox, premium && s.premiumActive]} onPress={() => setPremium(!premium)}>
            <View style={s.premiumLeft}>
              <Ionicons name="flash" size={22} color={premium ? "#000" : "#B7791F"} />
              <View style={{ flex: 1 }}>
                <Text style={[s.premiumTitle, premium && { color: "#000" }]}>⚡ PREMIUM-JOBB</Text>
                <Text style={[s.premiumDesc, premium && { color: "#000" }]}>Brådskande · gulmarkeras · syns högst upp i listan</Text>
              </View>
            </View>
            <View style={[s.checkBox, premium && s.checkBoxActive]}>{premium ? <Ionicons name="checkmark" size={16} color="#000" /> : null}</View>
          </TouchableOpacity>

          <Text style={s.label}>PLATS (STAD / OMRÅDE)</Text>
          <TextInput testID="loc-input" style={s.input} value={loc} onChangeText={setLoc} placeholder="t.ex. Södermalm, Stockholm" placeholderTextColor={C.textSub} />

          <View style={{ flexDirection: "row", gap: SP.md }}>
            <View style={{ flex: 1 }}>
              <Text style={s.label}>LATITUD</Text>
              <TextInput testID="lat-input" style={s.input} value={lat} onChangeText={setLat} keyboardType="numeric" placeholderTextColor={C.textSub} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.label}>LONGITUD</Text>
              <TextInput testID="lng-input" style={s.input} value={lng} onChangeText={setLng} keyboardType="numeric" placeholderTextColor={C.textSub} />
            </View>
          </View>

          <TouchableOpacity testID="post-job-btn" style={s.btn} onPress={submit} disabled={busy}>
            <Text style={s.btnText}>{busy ? "Publicerar..." : `Publicera jobb · ${20 + (premium ? 10 : 0)} kr`}</Text>
          </TouchableOpacity>
          <Text style={s.costHint}>Det kostar 20 kr att publicera en annons{premium ? " + 10 kr för premium" : ""}. Beloppet dras från din plånbok.</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  h1: { fontSize: 30, fontWeight: "900", color: C.text, letterSpacing: -0.5 },
  sub: { color: C.textSub, fontSize: 15, marginTop: 4, marginBottom: SP.lg },
  imageBox: { backgroundColor: C.bgSoft, borderRadius: R.lg, height: 180, alignItems: "center", justifyContent: "center", overflow: "hidden", borderWidth: 2, borderColor: C.border, borderStyle: "dashed" },
  image: { width: "100%", height: "100%" },
  imageHint: { color: C.text, fontWeight: "800", marginTop: 8 },
  imageSub: { color: C.textSub, fontSize: 12, marginTop: 2 },
  label: { fontSize: 11, fontWeight: "900", color: C.textSub, letterSpacing: 1.5, marginTop: SP.lg, marginBottom: SP.sm },
  input: { backgroundColor: C.bgSoft, borderRadius: R.md, padding: 14, fontSize: 16, color: C.text },
  catGrid: { flexDirection: "row", flexWrap: "wrap", gap: SP.sm },
  catBtn: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 12, paddingVertical: 10, borderRadius: R.pill, borderWidth: 1, borderColor: C.border, backgroundColor: C.bg },
  catActive: { backgroundColor: C.text, borderColor: C.text },
  catText: { fontWeight: "700", color: C.text, fontSize: 13 },
  catTextActive: { color: "#fff" },
  btn: { backgroundColor: C.accent, paddingVertical: 16, borderRadius: R.pill, alignItems: "center", marginTop: SP.xl },
  btnText: { color: "#fff", fontWeight: "800", fontSize: 16 },
  premiumBox: { marginTop: SP.lg, flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: SP.md, borderRadius: R.lg, borderWidth: 2, borderColor: "#FFD700", backgroundColor: "#FFFBEB", gap: SP.md },
  premiumActive: { backgroundColor: "#FFD700", borderColor: "#FFD700" },
  premiumLeft: { flexDirection: "row", alignItems: "center", gap: SP.md, flex: 1 },
  premiumTitle: { fontWeight: "900", fontSize: 13, color: "#B7791F", letterSpacing: 1 },
  premiumDesc: { fontSize: 12, color: "#92400E", marginTop: 2 },
  checkBox: { width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: "#B7791F", alignItems: "center", justifyContent: "center" },
  checkBoxActive: { backgroundColor: "#fff", borderColor: "#000" },
});
