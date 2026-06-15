import { BlurView } from "expo-blur";
import { isLiquidGlassAvailable } from "expo-glass-effect";
import { Redirect, Tabs } from "expo-router";
import { Icon, Label, NativeTabs } from "expo-router/unstable-native-tabs";
import { SymbolView } from "expo-symbols";
import { Feather, Ionicons } from "@expo/vector-icons";
import { Platform, StyleSheet, View, useColorScheme } from "react-native";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";

function NativeTabLayout() {
  return (
    <NativeTabs>
      <NativeTabs.Trigger name="index">
        <Icon sf={{ default: "house", selected: "house.fill" }} />
        <Label>Home</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="sessions">
        <Icon sf={{ default: "calendar", selected: "calendar" }} />
        <Label>Sessions</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="students">
        <Icon sf={{ default: "person.2", selected: "person.2.fill" }} />
        <Label>Students</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="roles">
        <Icon sf={{ default: "star.circle", selected: "star.circle.fill" }} />
        <Label>Roles</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="notifications">
        <Icon sf={{ default: "bell", selected: "bell.fill" }} />
        <Label>Notify</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="leave">
        <Icon sf={{ default: "doc.text", selected: "doc.text.fill" }} />
        <Label>Leave</Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <Icon sf={{ default: "person", selected: "person.fill" }} />
        <Label>Profile</Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}

function ClassicTabLayout() {
  const colors = useColors();
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const isIOS = Platform.OS === "ios";
  const isWeb = Platform.OS === "web";
  const isAndroid = Platform.OS === "android";

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.mutedForeground,
        tabBarStyle: {
          position: "absolute",
          backgroundColor: isIOS ? "transparent" : colors.card,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          elevation: isAndroid ? 8 : 0,
          shadowColor: colors.shadow,
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.06,
          shadowRadius: 8,
          ...(isWeb ? { height: 84, paddingBottom: 12 } : {}),
          ...(isAndroid ? { paddingBottom: 6, paddingTop: 4, height: 64 } : {}),
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontFamily: "Inter_600SemiBold",
          marginTop: 2,
        },
        tabBarBackground: () =>
          isIOS ? (
            <BlurView intensity={100} tint={isDark ? "dark" : "systemChromeMaterial"} style={StyleSheet.absoluteFill} />
          ) : isWeb ? (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.card }]} />
          ) : null,
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Home", tabBarIcon: ({ color, focused }) => isIOS ? <SymbolView name={focused ? "house.fill" : "house"} tintColor={color} size={22} /> : <Feather name="home" size={22} color={color} /> }} />
      <Tabs.Screen name="sessions" options={{ title: "Sessions", tabBarIcon: ({ color, focused }) => isIOS ? <SymbolView name="calendar" tintColor={color} size={22} /> : <Feather name="calendar" size={22} color={color} /> }} />
      <Tabs.Screen name="students" options={{ title: "Students", tabBarIcon: ({ color, focused }) => isIOS ? <SymbolView name={focused ? "person.2.fill" : "person.2"} tintColor={color} size={22} /> : <Feather name="users" size={22} color={color} /> }} />
      <Tabs.Screen name="roles" options={{ title: "Roles", tabBarIcon: ({ color, focused }) => isIOS ? <SymbolView name={focused ? "star.circle.fill" : "star.circle"} tintColor={color} size={22} /> : <Ionicons name={focused ? "star" : "star-outline"} size={22} color={color} /> }} />
      <Tabs.Screen name="notifications" options={{ title: "Notify", tabBarIcon: ({ color, focused }) => isIOS ? <SymbolView name={focused ? "bell.fill" : "bell"} tintColor={color} size={22} /> : <Feather name="bell" size={22} color={color} /> }} />
      <Tabs.Screen name="leave" options={{ title: "Leave", tabBarIcon: ({ color, focused }) => isIOS ? <SymbolView name={focused ? "doc.text.fill" : "doc.text"} tintColor={color} size={22} /> : <Feather name="file-text" size={22} color={color} /> }} />
      <Tabs.Screen name="profile" options={{ title: "Profile", tabBarIcon: ({ color, focused }) => isIOS ? <SymbolView name={focused ? "person.fill" : "person"} tintColor={color} size={22} /> : <Feather name="user" size={22} color={color} /> }} />
      <Tabs.Screen name="session/[id]" options={{ href: null }} />
    </Tabs>
  );
}

export default function ProfessorLayout() {
  const { user } = useAuth();
  if (!user || (user.role !== "professor" && user.role !== "admin")) {
    return <Redirect href="/login" />;
  }
  if (isLiquidGlassAvailable()) return <NativeTabLayout />;
  return <ClassicTabLayout />;
}
