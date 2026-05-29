import { useEffect, useState } from "react";
import { View, Text, TextInput, ScrollView, TouchableOpacity, StyleSheet, Alert, Image } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth, apiFetch } from "@/src/contexts/AuthContext";
import { C, R, SP } from "@/src/theme";

export default function Friends() {
  const { token } = useAuth();
  const router = useRouter();
  const [friends, setFriends] = useState<any[]>([]);
  const [pending, setPending] = useState<any[]>([]);
  const [q, setQ] = useState("");
  const [results, setResults] = useState<any[]>([]);

  async function load() {
    try { const f = await apiFetch(token, "/friends"); setFriends(f.friends); setPending(f.pending); } catch {}
  }
  useEffect(() => { load(); }, []);

  async function search() {
    if (!q.trim()) { setResults([]); return; }
    try { setResults(await apiFetch(token, `/users/search?q=${encodeURIComponent(q)}`)); } catch {}
  }
  useEffect(() => { const t = setTimeout(search, 300); return () => clearTimeout(t); }, [q]);

  async function sendRequest(uid: string) {
    try { await apiFetch(token, "/friends/request", { method: "POST", body: JSON.stringify({ to_user_id: uid }) }); Alert.alert("Skickat", "Vänförfrågan skickad"); }
    catch (e: any) { Alert.alert("Fel", e.message); }
  }
  async function accept(uid: string) {
    try { await apiFetch(token, "/friends/accept", { method: "POST", body: JSON.stringify({ to_user_id: uid }) }); load(); }
    catch (e: any) { Alert.alert("Fel", e.message); }
  }

  function renderAvatar(u: any) {
    if (u.avatar_b64) return <Image source={{ uri: u.avatar_b64 }} style={s.avatar} />;
    return <View style={[s.avatar, { backgroundColor: C.accent, alignItems: "center", justifyContent: "center" }]}><Text style={s.av}>{u.name.charAt(0).toUpperCase()}</Text></View>;
  }

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={s.iconBtn}><Ionicons name="chevron-back" size={22} color={C.text} /></TouchableOpacity>
        <Text style={s.title}>Vänner</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: SP.lg }} keyboardShouldPersistTaps="handled">
        <TextInput testID="search-input" style={s.search} value={q} onChangeText={setQ} placeholder="Sök användare på namn eller användarnamn" placeholderTextColor={C.textSub} />
        {results.length > 0 ? (<>
          <Text style={s.section}>SÖKRESULTAT</Text>
          {results.map(u => (
            <View key={u.id} style={s.row}>
              <TouchableOpacity onPress={() => router.push(`/user/${u.id}`)} style={{ flexDirection: "row", alignItems: "center", gap: SP.md, flex: 1 }}>
                {renderAvatar(u)}
                <View style={{ flex: 1 }}><Text style={s.name}>{u.name}</Text><Text style={s.email}>@{u.username}</Text></View>
              </TouchableOpacity>
              <TouchableOpacity testID={`add-${u.id}`} style={s.addBtn} onPress={() => sendRequest(u.id)}>
                <Ionicons name="person-add" size={16} color="#fff" />
              </TouchableOpacity>
            </View>
          ))}
        </>) : null}

        {pending.length > 0 ? (<>
          <Text style={s.section}>VÄNTANDE FÖRFRÅGNINGAR</Text>
          {pending.map(u => (
            <View key={u.id} style={s.row}>
              <TouchableOpacity onPress={() => router.push(`/user/${u.id}`)} style={{ flexDirection: "row", alignItems: "center", gap: SP.md, flex: 1 }}>
                {renderAvatar(u)}
                <View style={{ flex: 1 }}><Text style={s.name}>{u.name}</Text></View>
              </TouchableOpacity>
              <TouchableOpacity testID={`accept-${u.id}`} style={[s.addBtn, { backgroundColor: C.green }]} onPress={() => accept(u.id)}>
                <Ionicons name="checkmark" size={16} color="#fff" />
              </TouchableOpacity>
            </View>
          ))}
        </>) : null}

        <Text style={s.section}>DINA VÄNNER ({friends.length})</Text>
        {friends.length === 0 ? <Text style={s.empty}>Du har inga vänner än.</Text> : friends.map(u => (
          <TouchableOpacity key={u.id} style={s.row} onPress={() => router.push(`/chat/${u.id}`)}>
            {renderAvatar(u)}
            <View style={{ flex: 1 }}><Text style={s.name}>{u.name}</Text><Text style={s.email}>@{u.username}</Text></View>
            <Ionicons name="chatbubble-outline" size={18} color={C.textSub} />
          </TouchableOpacity>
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
  search: { backgroundColor: C.bgSoft, borderRadius: R.md, padding: 14, fontSize: 15, color: C.text },
  section: { fontSize: 11, fontWeight: "900", color: C.textSub, letterSpacing: 2, marginTop: SP.xl, marginBottom: SP.sm },
  row: { flexDirection: "row", alignItems: "center", gap: SP.md, paddingVertical: SP.md, borderBottomWidth: 1, borderColor: C.border },
  avatar: { width: 44, height: 44, borderRadius: 22 },
  av: { color: "#fff", fontWeight: "900", fontSize: 18 },
  name: { fontWeight: "800", color: C.text, fontSize: 15 },
  email: { color: C.textSub, fontSize: 12, marginTop: 2 },
  addBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: C.accent, alignItems: "center", justifyContent: "center" },
  empty: { color: C.textSub, textAlign: "center", paddingVertical: SP.lg },
});
