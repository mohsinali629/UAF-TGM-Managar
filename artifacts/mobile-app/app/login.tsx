import { useLogin } from "@workspace/api-client-react";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";

export default function LoginScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { signIn } = useAuth();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);

  const login = useLogin();

  const handleLogin = async () => {
    if (!identifier.trim() || !password.trim()) {
      Alert.alert("Required", "Please enter your credentials.");
      return;
    }
    try {
      const res = await login.mutateAsync({ data: { identifier: identifier.trim(), password } });
      let userData: any = { ...res.user };

      // Fetch committeeRole for students immediately after login
      if (res.user.role === "student" && !res.user.mustChangePassword) {
        try {
          const domain = process.env.EXPO_PUBLIC_DOMAIN;
          const profileRes = await fetch(`https://${domain}/api/student/profile`, {
            headers: { Authorization: `Bearer ${res.token}` },
          });
          if (profileRes.ok) {
            const profile = await profileRes.json();
            userData.committeeRole = profile.committeeRole ?? null;
          }
        } catch {}
      }

      await signIn(res.token, userData);
      if (res.user.mustChangePassword) {
        router.replace("/change-password");
      } else if (res.user.role === "professor" || res.user.role === "admin") {
        router.replace("/(professor)");
      } else {
        router.replace("/(student)");
      }
    } catch (e: any) {
      Alert.alert("Login failed", e?.data?.error ?? e?.message ?? "Invalid credentials");
    }
  };

  const s = StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scroll: {
      flexGrow: 1,
      justifyContent: "center",
      paddingHorizontal: 24,
      paddingTop: insets.top + 32,
      paddingBottom: insets.bottom + 40,
    },
    heroBox: {
      alignItems: "center",
      marginBottom: 40,
    },
    logoWrap: {
      width: 80,
      height: 80,
      borderRadius: 24,
      backgroundColor: colors.primary,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 20,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.3,
      shadowRadius: 16,
      elevation: 8,
    },
    heading: {
      fontSize: 30,
      fontFamily: "Inter_700Bold",
      color: colors.foreground,
      marginBottom: 6,
    },
    subheading: {
      fontSize: 15,
      fontFamily: "Inter_400Regular",
      color: colors.mutedForeground,
      textAlign: "center",
    },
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
      marginBottom: 20,
    },
    label: {
      fontSize: 13,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
      marginBottom: 8,
    },
    inputRow: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.muted,
      borderWidth: 1.5,
      borderRadius: colors.radius,
      marginBottom: 18,
      paddingHorizontal: 14,
    },
    input: {
      flex: 1,
      height: 52,
      fontSize: 15,
      fontFamily: "Inter_400Regular",
      color: colors.foreground,
    },
    btn: {
      backgroundColor: colors.primary,
      borderRadius: colors.radius,
      height: 54,
      justifyContent: "center",
      alignItems: "center",
      marginTop: 4,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.25,
      shadowRadius: 8,
      elevation: 4,
    },
    btnText: {
      color: "#fff",
      fontSize: 16,
      fontFamily: "Inter_700Bold",
      letterSpacing: 0.3,
    },
    dividerRow: {
      flexDirection: "row",
      alignItems: "center",
      marginVertical: 16,
    },
    divider: {
      flex: 1,
      height: 1,
      backgroundColor: colors.border,
    },
    dividerText: {
      marginHorizontal: 12,
      color: colors.mutedForeground,
      fontSize: 13,
      fontFamily: "Inter_400Regular",
    },
    registerBtn: {
      borderWidth: 1.5,
      borderColor: colors.primary + "60",
      borderRadius: colors.radius,
      height: 54,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: colors.primary + "08",
    },
    registerBtnText: {
      color: colors.primary,
      fontSize: 15,
      fontFamily: "Inter_600SemiBold",
    },
    footer: {
      alignItems: "center",
      paddingTop: 8,
    },
    footerText: {
      fontSize: 12,
      fontFamily: "Inter_400Regular",
      color: colors.mutedForeground,
    },
  });

  return (
    <KeyboardAvoidingView
      style={s.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <View style={s.heroBox}>
          <View style={s.logoWrap}>
            <Ionicons name="shield-checkmark" size={38} color="#fff" />
          </View>
          <Text style={s.heading}>TGM Portal</Text>
          <Text style={s.subheading}>Sign in to access your account</Text>
        </View>

        <View style={s.formCard}>
          <Text style={s.label}>Email or AG Number</Text>
          <View style={[s.inputRow, { borderColor: focusedField === "id" ? colors.primary : colors.border }]}>
            <Ionicons name="person-outline" size={18} color={focusedField === "id" ? colors.primary : colors.mutedForeground} style={{ marginRight: 10 }} />
            <TextInput
              style={s.input}
              value={identifier}
              onChangeText={setIdentifier}
              placeholder="admin@university.edu or AG00001"
              placeholderTextColor={colors.mutedForeground}
              autoCapitalize="none"
              keyboardType="email-address"
              onFocus={() => setFocusedField("id")}
              onBlur={() => setFocusedField(null)}
              testID="input-identifier"
            />
          </View>

          <Text style={s.label}>Password</Text>
          <View style={[s.inputRow, { borderColor: focusedField === "pw" ? colors.primary : colors.border }]}>
            <Ionicons name="lock-closed-outline" size={18} color={focusedField === "pw" ? colors.primary : colors.mutedForeground} style={{ marginRight: 10 }} />
            <TextInput
              style={s.input}
              value={password}
              onChangeText={setPassword}
              placeholder="Enter password"
              placeholderTextColor={colors.mutedForeground}
              secureTextEntry={!showPassword}
              onFocus={() => setFocusedField("pw")}
              onBlur={() => setFocusedField(null)}
              testID="input-password"
            />
            <Pressable onPress={() => setShowPassword(!showPassword)} testID="btn-toggle-password">
              <Ionicons name={showPassword ? "eye-off" : "eye"} size={20} color={colors.mutedForeground} />
            </Pressable>
          </View>

          <TouchableOpacity
            style={[s.btn, login.isPending && { opacity: 0.65 }]}
            onPress={handleLogin}
            disabled={login.isPending}
            testID="btn-login"
          >
            {login.isPending ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={s.btnText}>Sign In</Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={s.dividerRow}>
          <View style={s.divider} />
          <Text style={s.dividerText}>New student?</Text>
          <View style={s.divider} />
        </View>

        <TouchableOpacity
          style={s.registerBtn}
          onPress={() => router.push("/register")}
          testID="btn-register"
        >
          <Text style={s.registerBtnText}>Create Account</Text>
        </TouchableOpacity>

        <View style={s.footer}>
          <Text style={s.footerText}>TGM Management System</Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
