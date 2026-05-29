import { useState } from "react";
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
          <Text style={s.brand}>GigLink</Text>
          <Text style={s.h1}>Welcome back</Text>
          <Text style={s.sub}>Sign in to find or post local gigs.</Text>

          <View style={{ gap: SP.md, marginTop: SP.xl }}>
            <TextInput testID="email-input" style={s.input} placeholder="Email" placeholderTextColor={C.textSub}
              value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
            <TextInput testID="password-input" style={s.input} placeholder="Password" placeholderTextColor={C.textSub}
              value={password} onChangeText={setPassword} secureTextEntry />
            {err ? <Text style={s.err}>{err}</Text> : null}
            <TouchableOpacity testID="sign-in-btn" style={s.btnPrimary} onPress={onSubmit} disabled={busy}>
              <Text style={s.btnPrimaryText}>{busy ? "Signing in..." : "Sign in"}</Text>
            </TouchableOpacity>
            <Link href="/sign-up" asChild>
              <TouchableOpacity testID="go-signup-btn"><Text style={s.linkText}>New here? Create an account</Text></TouchableOpacity>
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
  btnPrimary: { backgroundColor: C.accent, paddingVertical: 16, borderRadius: R.pill, alignItems: "center", marginTop: SP.sm },
  btnPrimaryText: { color: "#fff", fontWeight: "800", fontSize: 16 },
  linkText: { color: C.accent, textAlign: "center", fontWeight: "700", marginTop: SP.md },
  err: { color: C.red, fontSize: 14 },
});
