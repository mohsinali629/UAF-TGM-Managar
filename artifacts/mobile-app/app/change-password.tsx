import { useChangePassword } from "@workspace/api-client-react";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";

export default function ChangePasswordScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, refreshUser } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);
  const changePassword = useChangePassword();

  const handle = async () => {
    if (!current || !next || !confirm) { Alert.alert("Required", "Please fill all fields."); return; }
    if (next !== confirm) { Alert.alert("Mismatch", "Passwords do not match."); return; }
    if (next.length < 8) { Alert.alert("Weak", "Password must be at least 8 characters."); return; }
    try {
      await changePassword.mutateAsync({ data: { currentPassword: current, newPassword: next } });
      if (user) refreshUser({ ...user, mustChangePassword: false });
      router.replace(user?.role === "student" ? "/(student)" : "/(professor)");
    } catch (e: any) {
      Alert.alert("Error", e?.data?.error ?? "Failed to change password.");
    }
  };

  const fields = [
    { key: "current", label: "Current Password", val: current, set: setCurrent },
    { key: "next", label: "New Password", val: next, set: setNext },
    { key: "confirm", label: "Confirm New Password", val: confirm, set: setConfirm },
  ];

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    scroll: { flexGrow: 1, justifyContent: "center", paddingHorizontal: 24, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 40 },
    warningBanner: {
      backgroundColor: colors.warning + "15",
      borderRadius: colors.radius,
      padding: 16,
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      marginBottom: 32,
      borderWidth: 1,
      borderColor: colors.warning + "30",
    },
    iconCircle: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: colors.warning,
      justifyContent: "center",
      alignItems: "center",
    },
    bannerTitle: { fontSize: 15, fontFamily: "Inter_700Bold", color: colors.warning },
    bannerSub: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 2, lineHeight: 18 },
    formCard: {
      backgroundColor: colors.card,
      borderRadius: colors.radius,
      padding: 24,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 12,
      elevation: 3,
      gap: 0,
    },
    label: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.foreground, marginBottom: 8 },
    inputRow: { flexDirection: "row", alignItems: "center", backgroundColor: colors.muted, borderWidth: 1.5, borderRadius: colors.radius, marginBottom: 18, paddingHorizontal: 14 },
    input: { flex: 1, height: 52, fontSize: 15, fontFamily: "Inter_400Regular", color: colors.foreground },
    btn: { backgroundColor: colors.primary, borderRadius: colors.radius, height: 54, justifyContent: "center", alignItems: "center", marginTop: 4, shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 8, elevation: 4 },
    btnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_700Bold" },
  });

  return (
    <KeyboardAvoidingView style={s.container} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <View style={s.warningBanner}>
          <View style={s.iconCircle}>
            <Ionicons name="lock-closed" size={24} color="#fff" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.bannerTitle}>Password Change Required</Text>
            <Text style={s.bannerSub}>You must set a new password before continuing.</Text>
          </View>
        </View>

        <View style={s.formCard}>
          {fields.map(({ key, label, val, set }) => (
            <View key={key}>
              <Text style={s.label}>{label}</Text>
              <View style={[s.inputRow, { borderColor: focusedField === key ? colors.primary : colors.border }]}>
                <Ionicons name="lock-closed-outline" size={18} color={focusedField === key ? colors.primary : colors.mutedForeground} style={{ marginRight: 10 }} />
                <TextInput
                  style={s.input}
                  value={val}
                  onChangeText={set}
                  placeholder="••••••••"
                  placeholderTextColor={colors.mutedForeground}
                  secureTextEntry={!show}
                  onFocus={() => setFocusedField(key)}
                  onBlur={() => setFocusedField(null)}
                />
                {key === "current" && (
                  <Pressable onPress={() => setShow(!show)}>
                    <Ionicons name={show ? "eye-off" : "eye"} size={20} color={colors.mutedForeground} />
                  </Pressable>
                )}
              </View>
            </View>
          ))}

          <TouchableOpacity style={[s.btn, changePassword.isPending && { opacity: 0.65 }]} onPress={handle} disabled={changePassword.isPending} testID="btn-change-password">
            {changePassword.isPending ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Update Password</Text>}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
