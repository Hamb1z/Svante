import { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, Switch } from "react-native";
import { Link, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/src/contexts/AuthContext";
import { C, R, SP } from "@/src/theme";

const GENDERS = [
  { id: "man", label: "Man" },
  { id: "kvinna", label: "Kvinna" },
  { id: "annat", label: "Annat" },
];

export default function SignUp() {
  const { signUp } = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState("");
  const [hasVehicle, setHasVehicle] = useState(false);
  const [vehicleInfo, setVehicleInfo] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit() {
    setErr(null); setBusy(true);
    try {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) throw new Error("Födelsedatum måste vara ÅÅÅÅ-MM-DD");
      await signUp({
        email: email.trim().toLowerCase(), password, name: name.trim(), username: username.trim().toLowerCase(),
        date_of_birth: dob, gender, has_vehicle: hasVehicle, vehicle_info: vehicleInfo,
      });
      router.replace("/(tabs)/explore");
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          <Text style={s.brand}>GIGLINK SVERIGE</Text>
          <Text style={s.h1}>Skapa konto</Text>
          <Text style={s.sub}>Du måste vara minst 18 år för att använda appen.</Text>

          <View style={{ gap: SP.md, marginTop: SP.xl }}>
            <TextInput testID="name-input" style={s.input} placeholder="Fullständigt namn" placeholderTextColor={C.textSub} value={name} onChangeText={setName} />
            <TextInput testID="username-input" style={s.input} placeholder="Användarnamn (utan @)" placeholderTextColor={C.textSub} value={username} onChangeText={setUsername} autoCapitalize="none" />
            <TextInput testID="email-input" style={s.input} placeholder="E-post" placeholderTextColor={C.textSub} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
            <TextInput testID="password-input" style={s.input} placeholder="Lösenord (minst 6 tecken)" placeholderTextColor={C.textSub} value={password} onChangeText={setPassword} secureTextEntry />
            <TextInput testID="dob-input" style={s.input} placeholder="Födelsedatum (ÅÅÅÅ-MM-DD)" placeholderTextColor={C.textSub} value={dob} onChangeText={setDob} />

            <Text style={s.label}>KÖN</Text>
            <View style={{ flexDirection: "row", gap: SP.sm }}>
              {GENDERS.map(g => (
                <TouchableOpacity key={g.id} testID={`gender-${g.id}`} style={[s.chip, gender === g.id && s.chipActive]} onPress={() => setGender(g.id)}>
                  <Text style={[s.chipText, gender === g.id && s.chipTextActive]}>{g.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={s.toggleRow}>
              <View style={{ flex: 1 }}>
                <Text style={s.toggleLabel}>Har du tillgång till fordon?</Text>
                <Text style={s.toggleHint}>Underlättar jobb som flytthjälp & skräphämtning</Text>
              </View>
              <Switch value={hasVehicle} onValueChange={setHasVehicle} thumbColor={hasVehicle ? C.accent : "#ccc"} />
            </View>
            {hasVehicle ? (
              <TextInput testID="vehicle-input" style={s.input} placeholder="Fordon (t.ex. Volvo V70 kombi)" placeholderTextColor={C.textSub} value={vehicleInfo} onChangeText={setVehicleInfo} />
            ) : null}

            <Text style={s.disclaimer}>Genom att skapa konto bekräftar du att du är minst 18 år.</Text>
            {err ? <Text style={s.err}>{err}</Text> : null}
            <TouchableOpacity testID="sign-up-btn" style={s.btn} onPress={onSubmit} disabled={busy}>
              <Text style={s.btnText}>{busy ? "Skapar konto..." : "Skapa konto"}</Text>
            </TouchableOpacity>
            <Link href="/sign-in" asChild>
              <TouchableOpacity testID="go-signin-btn"><Text style={s.linkText}>Har du redan ett konto? Logga in</Text></TouchableOpacity>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: SP.xl, flexGrow: 1, justifyContent: "center", paddingVertical: SP.xxl },
  brand: { fontSize: 11, fontWeight: "900", color: C.accent, letterSpacing: 2.5, marginBottom: SP.lg },
  h1: { fontSize: 36, fontWeight: "900", color: C.text, letterSpacing: -1 },
  sub: { fontSize: 15, color: C.textSub, marginTop: SP.sm },
  input: { backgroundColor: C.bgSoft, borderRadius: R.md, padding: 16, fontSize: 16, color: C.text },
  label: { fontSize: 11, fontWeight: "900", color: C.textSub, letterSpacing: 2, marginTop: SP.sm },
  chip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: R.pill, borderWidth: 1, borderColor: C.border },
  chipActive: { backgroundColor: C.text, borderColor: C.text },
  chipText: { fontSize: 13, fontWeight: "800", color: C.textSub },
  chipTextActive: { color: "#fff" },
  toggleRow: { flexDirection: "row", alignItems: "center", padding: SP.md, backgroundColor: C.bgSoft, borderRadius: R.md, gap: SP.md },
  toggleLabel: { fontWeight: "800", color: C.text, fontSize: 14 },
  toggleHint: { color: C.textSub, fontSize: 12, marginTop: 2 },
  disclaimer: { color: C.textSub, fontSize: 12 },
  btn: { backgroundColor: C.accent, paddingVertical: 16, borderRadius: R.pill, alignItems: "center", marginTop: SP.sm },
  btnText: { color: "#fff", fontWeight: "800", fontSize: 16 },
  linkText: { color: C.accent, textAlign: "center", fontWeight: "700", marginTop: SP.md },
  err: { color: C.red, fontSize: 14 },
});
