import { useEffect, useRef, useState } from "react";
import { View, Text, TextInput, ScrollView, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth, apiFetch } from "@/src/contexts/AuthContext";
import { C, R, SP } from "@/src/theme";

type Msg = { id: string; from_user_id: string; to_user_id: string; text: string; created_at: string };

export default function Chat() {
  const { id, job } = useLocalSearchParams<{ id: string; job?: string }>();
  const { token, user } = useAuth();
  const router = useRouter();
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [other, setOther] = useState<{ name: string } | null>(null);
  const [text, setText] = useState("");
  const scrollRef = useRef<ScrollView>(null);

  async function load() {
    try { setMsgs(await apiFetch(token, `/messages/${id}`)); } catch {}
    try { setOther(await apiFetch(token, `/users/${id}`)); } catch {}
  }
  useEffect(() => {
    load();
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [id]);

  async function send() {
    if (!text.trim()) return;
    const t = text.trim();
    setText("");
    try {
      await apiFetch(token, "/messages", { method: "POST", body: JSON.stringify({ to_user_id: id, text: t, job_id: job || null }) });
      await load();
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
    } catch {}
  }

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={s.iconBtn}><Ionicons name="chevron-back" size={22} color={C.text} /></TouchableOpacity>
        <TouchableOpacity onPress={() => router.push(`/user/${id}`)} style={{ flex: 1, alignItems: "center" }}>
          <Text style={s.name}>{other?.name || "Chatt"}</Text>
        </TouchableOpacity>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView ref={scrollRef} contentContainerStyle={{ padding: SP.lg, gap: SP.sm }} onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}>
          {msgs.length === 0 ? (
            <Text style={s.empty}>Inga meddelanden än. Säg hej!</Text>
          ) : msgs.map(m => {
            const mine = m.from_user_id === user?.id;
            return (
              <View key={m.id} style={[s.bubble, mine ? s.mine : s.theirs]}>
                <Text style={[s.bubbleText, mine && { color: "#fff" }]}>{m.text}</Text>
              </View>
            );
          })}
        </ScrollView>
        <View style={s.inputBar}>
          <TextInput testID="chat-input" style={s.input} value={text} onChangeText={setText} placeholder="Skriv ett meddelande..." placeholderTextColor={C.textSub} />
          <TouchableOpacity testID="send-btn" style={s.sendBtn} onPress={send}>
            <Ionicons name="send" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: SP.lg, paddingVertical: SP.md, borderBottomWidth: 1, borderColor: C.border },
  iconBtn: { padding: 8, backgroundColor: C.bgSoft, borderRadius: 999 },
  name: { fontSize: 17, fontWeight: "800", color: C.text },
  empty: { textAlign: "center", color: C.textSub, marginTop: 40 },
  bubble: { padding: 12, borderRadius: R.lg, maxWidth: "75%" },
  mine: { backgroundColor: C.accent, alignSelf: "flex-end", borderBottomRightRadius: 4 },
  theirs: { backgroundColor: C.bgSoft, alignSelf: "flex-start", borderBottomLeftRadius: 4 },
  bubbleText: { fontSize: 15, color: C.text },
  inputBar: { flexDirection: "row", alignItems: "center", gap: SP.sm, padding: SP.md, borderTopWidth: 1, borderColor: C.border, backgroundColor: C.bg },
  input: { flex: 1, backgroundColor: C.bgSoft, borderRadius: 999, paddingHorizontal: SP.lg, paddingVertical: 12, fontSize: 15, color: C.text },
  sendBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.accent, alignItems: "center", justifyContent: "center" },
});
