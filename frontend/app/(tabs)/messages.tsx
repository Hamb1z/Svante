import { useState, useCallback } from "react";
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator, Image } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth, apiFetch } from "@/src/contexts/AuthContext";
import { C, R, SP } from "@/src/theme";

type Thread = { user_id: string; name: string; avatar_b64?: string; last_text: string; last_at: string };

export default function Messages() {
  const { token } = useAuth();
  const router = useRouter();
  const [threads, setThreads] = useState<Thread[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try { setThreads(await apiFetch(token, "/messages/threads")); } catch {}
    setLoading(false);
  }, [token]);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <Text style={s.h1}>Chatt</Text>
        <TouchableOpacity testID="open-friends" style={s.iconBtn} onPress={() => router.push("/friends")}>
          <Ionicons name="people" size={22} color={C.text} />
        </TouchableOpacity>
      </View>

      {loading ? <ActivityIndicator style={{ marginTop: 40 }} color={C.accent} /> : (
        <ScrollView contentContainerStyle={{ padding: SP.lg, paddingBottom: 100 }}>
          {threads.length === 0 ? (
            <View style={{ alignItems: "center", marginTop: 60 }}>
              <Ionicons name="chatbubbles-outline" size={48} color={C.textSub} />
              <Text style={s.empty}>Inga konversationer än</Text>
              <Text style={s.emptySub}>När du accepterar en ansökan öppnas en chatt här</Text>
            </View>
          ) : threads.map(t => (
            <TouchableOpacity key={t.user_id} testID={`thread-${t.user_id}`} style={s.row} onPress={() => router.push(`/chat/${t.user_id}`)}>
              {t.avatar_b64 ? (
                <Image source={{ uri: t.avatar_b64 }} style={s.avatar} />
              ) : (
                <View style={s.avatarFallback}><Text style={s.avatarTxt}>{(t.name || "?").charAt(0).toUpperCase()}</Text></View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={s.name}>{t.name}</Text>
                <Text style={s.preview} numberOfLines={1}>{t.last_text}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={C.textSub} />
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: SP.lg, paddingTop: SP.md },
  h1: { fontSize: 30, fontWeight: "900", color: C.text, letterSpacing: -0.5 },
  iconBtn: { padding: 10, backgroundColor: C.bgSoft, borderRadius: R.pill },
  row: { flexDirection: "row", alignItems: "center", gap: SP.md, padding: SP.md, borderRadius: R.lg, marginBottom: SP.sm },
  avatar: { width: 50, height: 50, borderRadius: 25 },
  avatarFallback: { width: 50, height: 50, borderRadius: 25, backgroundColor: C.accent, alignItems: "center", justifyContent: "center" },
  avatarTxt: { color: "#fff", fontWeight: "900", fontSize: 20 },
  name: { fontSize: 16, fontWeight: "800", color: C.text },
  preview: { fontSize: 14, color: C.textSub, marginTop: 2 },
  empty: { fontSize: 17, fontWeight: "700", color: C.text, marginTop: SP.md },
  emptySub: { fontSize: 14, color: C.textSub, marginTop: 4, textAlign: "center", paddingHorizontal: 40 },
});
