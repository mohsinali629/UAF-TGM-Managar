import { useValidateStudentIdentity, useRegisterStudent } from "@workspace/api-client-react";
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

export default function RegisterScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { signIn } = useAuth();

  const [step, setStep] = useState<1 | 2>(1);
  const [agNumber, setAgNumber] = useState("");
  const [tgmCode, setTgmCode] = useState("");
  const [studentName, setStudentName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);

  const validate = useValidateStudentIdentity();
  const register = useRegisterStudent();

  const handleValidate = async () => {
    if (!agNumber.trim() || !tgmCode.trim()) {
      Alert.alert("Required", "Please enter your AG Number and TGM Code.");
      return;
    }
    try {
      const res = await validate.mutateAsync({ data: { agNumber: agNumber.trim().toUpperCase(), tgmCode: tgmCode.trim().toUpperCase() } });
      setStudentName(res.name ?? "");
      setStep(2);
    } catch (e: any) {
      Alert.alert("Not Found", e?.data?.error ?? "Student not found in this TGM.");
    }
  };

  const handleRegister = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert("Required", "Please fill all fields.");
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert("Mismatch", "Passwords do not match.");
      return;
    }
    if (password.length < 8) {
      Alert.alert("Weak Password", "Password must be at least 8 characters.");
      return;
    }
    try {
      const res = await register.mutateAsync({
        data: { agNumber: agNumber.trim().toUpperCase(), tgmCode: tgmCode.trim().toUpperCase(), email: email.trim(), phone: phone.trim() || "", password },
      });
      await signIn(res.token, res.user as any);
      router.replace("/(student)");
    } catch (e: any) {
      Alert.alert("Registration failed", e?.data?.error ?? e?.message ?? "Please try again.");
    }
  };

  const inputStyle = (field: string) => ({
    flexDirection: "row" as const,
    alignItems: "center" as const,
    backgroundColor: colors.muted,
    borderWidth: 1.5,
    borderColor: focusedField === field ? colors.primary : colors.border,
    borderRadius: colors.radius,
    marginBottom: 16,
    paddingHorizontal: 14,
  });

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    scroll: { flexGrow: 1, paddingHorizontal: 24, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 40 },
    backBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.card, justifyContent: "center", alignItems: "center", marginBottom: 24, borderWidth: 1, borderColor: colors.border, shadowColor: colors.shadow, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 1 },
    stepRow: { flexDirection: "row", alignItems: "center", marginBottom: 32, paddingHorizontal: 4 },
    stepCircle: { width: 32, height: 32, borderRadius: 16, justifyContent: "center", alignItems: "center" },
    stepText: { fontSize: 13, fontFamily: "Inter_700Bold" },
    stepLabel: { fontSize: 11, fontFamily: "Inter_600SemiBold", marginTop: 4 },
    stepLine: { flex: 1, height: 2, borderRadius: 1, marginHorizontal: 6 },
    stepBlock: { alignItems: "center" },
    heading: { fontSize: 26, fontFamily: "Inter_700Bold", color: colors.foreground, marginBottom: 6 },
    sub: { fontSize: 14, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginBottom: 28, lineHeight: 20 },
    studentCard: { backgroundColor: colors.primary + "12", borderRadius: colors.radius, padding: 16, marginBottom: 24, flexDirection: "row", alignItems: "center", gap: 14, borderWidth: 1, borderColor: colors.primary + "30" },
    studentName: { fontSize: 16, fontFamily: "Inter_700Bold", color: colors.primary },
    studentSub: { fontSize: 13, color: colors.mutedForeground, fontFamily: "Inter_400Regular", marginTop: 2 },
    label: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.foreground, marginBottom: 8 },
    input: { flex: 1, height: 52, fontSize: 15, fontFamily: "Inter_400Regular", color: colors.foreground },
    btn: { backgroundColor: colors.primary, borderRadius: colors.radius, height: 54, justifyContent: "center", alignItems: "center", marginTop: 8, shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 8, elevation: 4 },
    btnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_700Bold" },
    optional: { color: colors.mutedForeground, fontFamily: "Inter_400Regular" },
  });

  return (
    <KeyboardAvoidingView style={s.container} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={s.scroll} keyboardShouldPersistTaps="handled">
        <TouchableOpacity style={s.backBtn} onPress={() => step === 2 ? setStep(1) : router.back()} testID="btn-back">
          <Ionicons name="arrow-back" size={20} color={colors.foreground} />
        </TouchableOpacity>

        <View style={s.stepRow}>
          {([1, 2] as const).map((n) => (
            <React.Fragment key={n}>
              <View style={s.stepBlock}>
                <View style={[s.stepCircle, { backgroundColor: step >= n ? colors.primary : colors.muted }]}>
                  {step > n ? (
                    <Ionicons name="checkmark" size={16} color="#fff" />
                  ) : (
                    <Text style={[s.stepText, { color: step >= n ? "#fff" : colors.mutedForeground }]}>{n}</Text>
                  )}
                </View>
                <Text style={[s.stepLabel, { color: step >= n ? colors.primary : colors.mutedForeground }]}>
                  {n === 1 ? "Verify" : "Account"}
                </Text>
              </View>
              {n < 2 && <View style={[s.stepLine, { backgroundColor: step >= 2 ? colors.primary : colors.border }]} />}
            </React.Fragment>
          ))}
        </View>

        {step === 1 ? (
          <>
            <Text style={s.heading}>Verify Identity</Text>
            <Text style={s.sub}>Enter your AG Number and TGM Code provided by your professor.</Text>

            <Text style={s.label}>AG Number</Text>
            <View style={inputStyle("ag")}>
              <Ionicons name="card-outline" size={18} color={focusedField === "ag" ? colors.primary : colors.mutedForeground} style={{ marginRight: 10 }} />
              <TextInput style={s.input} value={agNumber} onChangeText={setAgNumber} placeholder="e.g. AG00001" placeholderTextColor={colors.mutedForeground} autoCapitalize="characters" onFocus={() => setFocusedField("ag")} onBlur={() => setFocusedField(null)} testID="input-ag-number" />
            </View>

            <Text style={s.label}>TGM Code</Text>
            <View style={inputStyle("tgm")}>
              <Ionicons name="school-outline" size={18} color={focusedField === "tgm" ? colors.primary : colors.mutedForeground} style={{ marginRight: 10 }} />
              <TextInput style={s.input} value={tgmCode} onChangeText={setTgmCode} placeholder="e.g. TGM-001" placeholderTextColor={colors.mutedForeground} autoCapitalize="characters" onFocus={() => setFocusedField("tgm")} onBlur={() => setFocusedField(null)} testID="input-tgm-code" />
            </View>

            <TouchableOpacity style={[s.btn, validate.isPending && { opacity: 0.65 }]} onPress={handleValidate} disabled={validate.isPending} testID="btn-verify">
              {validate.isPending ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Verify Identity</Text>}
            </TouchableOpacity>
          </>
        ) : (
          <>
            <Text style={s.heading}>Create Account</Text>
            <Text style={s.sub}>Set up your login credentials to access the student portal.</Text>

            <View style={s.studentCard}>
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, justifyContent: "center", alignItems: "center" }}>
                <Text style={{ fontSize: 18, fontFamily: "Inter_700Bold", color: "#fff" }}>{studentName.charAt(0).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.studentName}>{studentName}</Text>
                <Text style={s.studentSub}>{agNumber} · {tgmCode}</Text>
              </View>
              <Ionicons name="checkmark-circle" size={22} color={colors.success} />
            </View>

            <Text style={s.label}>Email</Text>
            <View style={inputStyle("email")}>
              <Ionicons name="mail-outline" size={18} color={focusedField === "email" ? colors.primary : colors.mutedForeground} style={{ marginRight: 10 }} />
              <TextInput style={s.input} value={email} onChangeText={setEmail} placeholder="your@email.com" placeholderTextColor={colors.mutedForeground} autoCapitalize="none" keyboardType="email-address" onFocus={() => setFocusedField("email")} onBlur={() => setFocusedField(null)} testID="input-email" />
            </View>

            <Text style={s.label}>Phone <Text style={s.optional}>(optional)</Text></Text>
            <View style={inputStyle("phone")}>
              <Ionicons name="call-outline" size={18} color={focusedField === "phone" ? colors.primary : colors.mutedForeground} style={{ marginRight: 10 }} />
              <TextInput style={s.input} value={phone} onChangeText={setPhone} placeholder="01x-xxxxxxx" placeholderTextColor={colors.mutedForeground} keyboardType="phone-pad" onFocus={() => setFocusedField("phone")} onBlur={() => setFocusedField(null)} testID="input-phone" />
            </View>

            <Text style={s.label}>Password</Text>
            <View style={inputStyle("pw")}>
              <Ionicons name="lock-closed-outline" size={18} color={focusedField === "pw" ? colors.primary : colors.mutedForeground} style={{ marginRight: 10 }} />
              <TextInput style={s.input} value={password} onChangeText={setPassword} placeholder="Min. 8 characters" placeholderTextColor={colors.mutedForeground} secureTextEntry={!showPassword} onFocus={() => setFocusedField("pw")} onBlur={() => setFocusedField(null)} testID="input-password" />
              <Pressable onPress={() => setShowPassword(!showPassword)}>
                <Ionicons name={showPassword ? "eye-off" : "eye"} size={20} color={colors.mutedForeground} />
              </Pressable>
            </View>

            <Text style={s.label}>Confirm Password</Text>
            <View style={inputStyle("cpw")}>
              <Ionicons name="lock-closed-outline" size={18} color={focusedField === "cpw" ? colors.primary : colors.mutedForeground} style={{ marginRight: 10 }} />
              <TextInput style={s.input} value={confirmPassword} onChangeText={setConfirmPassword} placeholder="Repeat password" placeholderTextColor={colors.mutedForeground} secureTextEntry={!showPassword} onFocus={() => setFocusedField("cpw")} onBlur={() => setFocusedField(null)} testID="input-confirm-password" />
            </View>

            <TouchableOpacity style={[s.btn, register.isPending && { opacity: 0.65 }]} onPress={handleRegister} disabled={register.isPending} testID="btn-register">
              {register.isPending ? <ActivityIndicator color="#fff" /> : <Text style={s.btnText}>Create Account</Text>}
            </TouchableOpacity>
          </>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
