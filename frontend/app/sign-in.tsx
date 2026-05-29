import { useState, useEffect } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { Link, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/src/contexts/AuthContext";
import { C, R, SP } from "@/src/theme";

export default function SignIn() {
  const { signIn } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    import("@/src/utils/storage").then(({ storage }) => {
      storage.getItem<string>("lastEmail", "").then(e => { if (e) setEmail(e); });
    });
  }, []);

  async function onSubmit() {
    setErr(null); setBusy(true);
    try {
      await signIn(email.trim().toLowerCase(), password);
      router.replace("/(tabs)/explore");
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          <Text style={s.brand}>SERVORA</Text>
          <Text style={s.h1}>Välkommen{"\n"}tillbaka</Text>
          <Text style={s.sub}>Logga in för att hitta eller lägga upp uppdrag i ditt närområde.</Text>

          <View style={{ gap: SP.md, marginTop: SP.xl }}>
            <TextInput testID="email-input" style={s.input} placeholder="E-post" placeholderTextColor={C.textSub}
              value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
            <TextInput testID="password-input" style={s.input} placeholder="Lösenord" placeholderTextColor={C.textSub}
              value={password} onChangeText={setPassword} secureTextEntry />
            {err ? <Text style={s.err}>{err}</Text> : null}
            <TouchableOpacity testID="sign-in-btn" style={s.btn} onPress={onSubmit} disabled={busy}>
              <Text style={s.btnText}>{busy ? "Loggar in..." : "Logga in"}</Text>
            </TouchableOpacity>
            <Link href="/sign-up" asChild>
              <TouchableOpacity testID="go-signup-btn"><Text style={s.link}>Ny här? Skapa ett konto</Text></TouchableOpacity>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  scroll: { padding: SP.xl, flexGrow: 1, justifyContent: "center" },
  brand: { fontSize: 11, fontWeight: "900", color: C.accent, letterSpacing: 2.5, marginBottom: SP.xl },
  h1: { fontSize: 40, fontWeight: "900", color: C.text, letterSpacing: -1.5, lineHeight: 42 },
  sub: { fontSize: 15, color: C.textSub, marginTop: SP.md, lineHeight: 22 },
  input: { backgroundColor: C.bgSoft, borderRadius: R.md, padding: 16, fontSize: 16, color: C.text },
  btn: { backgroundColor: C.accent, paddingVertical: 16, borderRadius: R.pill, alignItems: "center", marginTop: SP.sm },
  btnText: { color: "#fff", fontWeight: "800", fontSize: 16 },
  link: { color: C.accent, textAlign: "center", fontWeight: "700", marginTop: SP.md },
  err: { color: C.red, fontSize: 14 },
});
