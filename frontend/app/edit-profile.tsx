import { useState } from "react";
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Image, Alert, KeyboardAvoidingView, Platform, Switch } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth, apiFetch } from "@/src/contexts/AuthContext";
import { C, R, SP } from "@/src/theme";
import { pickImageBase64 } from "@/src/utils/imagePicker";

export default function EditProfile() {
  const { user, token, refresh } = useAuth();
  const router = useRouter();
  const [name, setName] = useState(user?.name || "");
  const [username, setUsername] = useState(user?.username || "");
  const [bio, setBio] = useState(user?.bio || "");
  const [avatar, setAvatar] = useState<string>(user?.avatar_b64 || "");
  const [hasVehicle, setHasVehicle] = useState(user?.has_vehicle || false);
  const [vehicleInfo, setVehicleInfo] = useState(user?.vehicle_info || "");
  const [busy, setBusy] = useState(false);

  async function pickAvatar() {
    const img = await pickImageBase64(0.4, [1, 1]);
    if (img) setAvatar(img);
  }

  async function save() {
    setBusy(true);
    try {
      await apiFetch(token, "/users/me", {
        method: "PATCH",
        body: JSON.stringify({ name, username, bio, avatar_b64: avatar, has_vehicle: hasVehicle, vehicle_info: vehicleInfo }),
      });
      await refresh();
      router.back();
    } catch (e: any) { Alert.alert("Fel", e.message); } finally { setBusy(false); }
  }

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.header}>
        <TouchableOpacity testID="back-btn" onPress={() => router.back()} style={s.iconBtn}><Ionicons name="chevron-back" size={22} color={C.text} /></TouchableOpacity>
        <Text style={s.title}>Redigera profil</Text>
        <View style={{ width: 40 }} />
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: SP.lg, paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
          <TouchableOpacity testID="pick-avatar" style={s.avatarPick} onPress={pickAvatar}>
            {avatar ? (
              <Image source={{ uri: avatar }} style={s.avatar} />
            ) : (
              <View style={[s.avatar, s.avatarFb]}><Ionicons name="camera" size={32} color={C.textSub} /></View>
            )}
            <Text style={s.avatarHint}>Tryck för att byta profilbild</Text>
          </TouchableOpacity>

          <Text style={s.label}>NAMN</Text>
          <TextInput testID="name-input" style={s.input} value={name} onChangeText={setName} placeholderTextColor={C.textSub} />

          <Text style={s.label}>ANVÄNDARNAMN</Text>
          <TextInput testID="username-input" style={s.input} value={username} onChangeText={setUsername} autoCapitalize="none" placeholderTextColor={C.textSub} />

          <Text style={s.label}>BIO</Text>
          <TextInput testID="bio-input" style={[s.input, { height: 90, textAlignVertical: "top" }]} multiline value={bio} onChangeText={setBio} placeholder="Berätta lite om dig själv..." placeholderTextColor={C.textSub} />

          <View style={s.toggleRow}>
            <Text style={s.toggleLabel}>Har fordon</Text>
            <Switch value={hasVehicle} onValueChange={setHasVehicle} thumbColor={hasVehicle ? C.accent : "#ccc"} />
          </View>
          {hasVehicle ? (
            <TextInput testID="vehicle-input" style={s.input} value={vehicleInfo} onChangeText={setVehicleInfo} placeholder="t.ex. Volvo V70" placeholderTextColor={C.textSub} />
          ) : null}

          <TouchableOpacity testID="save-btn" style={s.btn} onPress={save} disabled={busy}>
            <Text style={s.btnText}>{busy ? "Sparar..." : "Spara"}</Text>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: SP.lg, paddingVertical: SP.md, borderBottomWidth: 1, borderColor: C.border },
  iconBtn: { padding: 8, backgroundColor: C.bgSoft, borderRadius: 999 },
  title: { fontSize: 17, fontWeight: "800", color: C.text },
  avatarPick: { alignItems: "center", marginBottom: SP.lg },
  avatar: { width: 100, height: 100, borderRadius: 50 },
  avatarFb: { backgroundColor: C.bgSoft, alignItems: "center", justifyContent: "center" },
  avatarHint: { marginTop: SP.sm, color: C.accent, fontWeight: "700" },
  label: { fontSize: 11, fontWeight: "900", color: C.textSub, letterSpacing: 2, marginTop: SP.md, marginBottom: SP.sm },
  input: { backgroundColor: C.bgSoft, borderRadius: R.md, padding: 14, fontSize: 16, color: C.text },
  toggleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: SP.md, backgroundColor: C.bgSoft, borderRadius: R.md, marginTop: SP.md },
  toggleLabel: { fontWeight: "700", color: C.text },
  btn: { backgroundColor: C.accent, paddingVertical: 16, borderRadius: R.pill, alignItems: "center", marginTop: SP.xl },
  btnText: { color: "#fff", fontWeight: "800", fontSize: 16 },
});
