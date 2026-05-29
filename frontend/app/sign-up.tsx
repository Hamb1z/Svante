import { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { Link, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/src/contexts/AuthContext";
import { C, R, SP } from "@/src/theme";

export default function SignUp() {
  const { signUp } = useAuth();
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [dob, setDob] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit() {
    setErr(null); setBusy(true);
    try {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) throw new Error("DOB must be YYYY-MM-DD");
      await signUp(email.trim().toLowerCase(), password, name.trim(), dob);
      router.replace("/(tabs)/explore");
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  }

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
          <Text style={s.brand}>GigLink</Text>
          <Text style={s.h1}>Create account</Text>
          <Text style={s.sub}>You must be 18+ to join.</Text>

          <View style={{ gap: SP.md, marginTop: SP.xl }}>
            <TextInput testID="name-input" style={s.input} placeholder="Full name" placeholderTextColor={C.textSub} value={name} onChangeText={setName} />
            <TextInput testID="email-input" style={s.input} placeholder="Email" placeholderTextColor={C.textSub} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
            <TextInput testID="password-input" style={s.input} placeholder="Password (min 6 chars)" placeholderTextColor={C.textSub} value={password} onChangeText={setPassword} secureTextEntry />
            <TextInput testID="dob-input" style={s.input} placeholder="Date of birth (YYYY-MM-DD)" placeholderTextColor={C.textSub} value={dob} onChangeText={setDob} />
            <Text style={s.disclaimer}>By signing up you confirm you are at least 18 years old.</Text>
            {err ? <Text style={s.err}>{err}</Text> : null}
            <TouchableOpacity testID="sign-up-btn" style={s.btnPrimary} onPress={onSubmit} disabled={busy}>
              <Text style={s.btnPrimaryText}>{busy ? "Creating..." : "Create account"}</Text>
            </TouchableOpacity>
            <Link href="/sign-in" asChild>
              <TouchableOpacity testID="go-signin-btn"><Text style={s.linkText}>Have an account? Sign in</Text></TouchableOpacity>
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
  brand: { fontSize: 18, fontWeight: "900", color: C.accent, letterSpacing: 2, marginBottom: SP.lg },
  h1: { fontSize: 36, fontWeight: "900", color: C.text, letterSpacing: -1 },
  sub: { fontSize: 16, color: C.textSub, marginTop: SP.sm },
  input: { backgroundColor: C.bgSoft, borderRadius: R.md, padding: 16, fontSize: 16, color: C.text },
  disclaimer: { color: C.textSub, fontSize: 12 },
  btnPrimary: { backgroundColor: C.accent, paddingVertical: 16, borderRadius: R.pill, alignItems: "center", marginTop: SP.sm },
  btnPrimaryText: { color: "#fff", fontWeight: "800", fontSize: 16 },
  linkText: { color: C.accent, textAlign: "center", fontWeight: "700", marginTop: SP.md },
  err: { color: C.red, fontSize: 14 },
});
