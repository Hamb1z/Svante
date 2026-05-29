import { Tabs } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/src/contexts/AuthContext";
import { Redirect } from "expo-router";
import { useTheme } from "@/src/theme";
import { View } from "react-native";

export default function TabsLayout() {
  const { user, loading } = useAuth();
  const { C } = useTheme();
  if (loading) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  if (!user) return <Redirect href="/sign-in" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.accent,
        tabBarInactiveTintColor: C.textSub,
        tabBarStyle: { backgroundColor: C.bg, borderTopColor: C.border, height: 64, paddingBottom: 8, paddingTop: 8 },
        tabBarLabelStyle: { fontWeight: "700", fontSize: 11 },
      }}
    >
      <Tabs.Screen name="explore" options={{ title: "Utforska", tabBarIcon: ({ color, size }) => <Ionicons name="compass-outline" size={size} color={color} /> }} />
      <Tabs.Screen name="my-gigs" options={{ title: "Mina jobb", tabBarIcon: ({ color, size }) => <Ionicons name="briefcase-outline" size={size} color={color} /> }} />
      <Tabs.Screen name="post" options={{ title: "Lägg upp", tabBarIcon: ({ size }) => <Ionicons name="add-circle" size={size + 6} color={C.accent} /> }} />
      <Tabs.Screen name="messages" options={{ title: "Chatt", tabBarIcon: ({ color, size }) => <Ionicons name="chatbubble-outline" size={size} color={color} /> }} />
      <Tabs.Screen name="profile" options={{ title: "Profil", tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" size={size} color={color} /> }} />
    </Tabs>
  );
}
