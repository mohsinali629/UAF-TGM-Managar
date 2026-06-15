import { useChangePassword } from "@workspace/api-client-react";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";

interface Props {
  visible: boolean;
  onClose: () => void;
}

export function ChangePasswordModal({ visible, onClose }: Props) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const changePassword = useChangePassword();

  const handleClose = () => {
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    onClose();
  };

  const handleSubmit = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      Alert.alert("Required", "Please fill in all fields.");
      return;
    }
    if (newPassword.length < 6) {
      Alert.alert("Too Short", "New password must be at least 6 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert("Mismatch", "New password and confirmation do not match.");
      return;
    }
    try {
      await changePassword.mutateAsync({
        data: { currentPassword, newPassword },
      });
      Alert.alert("Success", "Your password has been updated.", [
        { text: "OK", onPress: handleClose },
      ]);
    } catch (e: any) {
      Alert.alert("Error", e?.data?.error ?? "Failed to change password.");
    }
  };

  const s = StyleSheet.create({
    overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
    sheet: {
      backgroundColor: colors.card,
      borderTopLeftRadius: colors.radius,
      borderTopRightRadius: colors.radius,
      padding: 28,
      paddingBottom: insets.bottom + 28,
    },
    handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: "center", marginBottom: 20 },
    title: { fontSize: 20, fontFamily: "Inter_700Bold", color: colors.foreground, marginBottom: 4 },
    sub: { fontSize: 14, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginBottom: 24, lineHeight: 20 },
    label: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.foreground, marginBottom: 8 },
    inputRow: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.muted,
      borderRadius: colors.radius,
      paddingHorizontal: 14,
      borderWidth: 1.5,
      borderColor: colors.border,
      marginBottom: 16,
    },
    input: {
      flex: 1,
      height: 52,
      fontSize: 15,
      fontFamily: "Inter_400Regular",
      color: colors.foreground,
    },
    eyeBtn: { padding: 6 },
    submitBtn: {
      backgroundColor: colors.primary,
      borderRadius: colors.radius,
      height: 54,
      justifyContent: "center",
      alignItems: "center",
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.25,
      shadowRadius: 8,
      elevation: 4,
    },
    submitText: { color: "#fff", fontSize: 16, fontFamily: "Inter_700Bold" },
    cancelBtn: { height: 44, justifyContent: "center", alignItems: "center", marginTop: 6 },
    cancelText: { color: colors.mutedForeground, fontSize: 15, fontFamily: "Inter_400Regular" },
  });

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
        <View style={s.overlay}>
          <View style={s.sheet}>
            <View style={s.handle} />
            <Text style={s.title}>Change Password</Text>
            <Text style={s.sub}>Enter your current password, then choose a new one (min. 6 characters).</Text>

            <Text style={s.label}>Current Password</Text>
            <View style={s.inputRow}>
              <TextInput
                style={s.input}
                value={currentPassword}
                onChangeText={setCurrentPassword}
                secureTextEntry={!showCurrent}
                placeholder="Enter current password"
                placeholderTextColor={colors.mutedForeground}
                autoCapitalize="none"
                testID="input-current-password"
              />
              <TouchableOpacity style={s.eyeBtn} onPress={() => setShowCurrent(!showCurrent)}>
                <Ionicons name={showCurrent ? "eye-off" : "eye"} size={20} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>

            <Text style={s.label}>New Password</Text>
            <View style={s.inputRow}>
              <TextInput
                style={s.input}
                value={newPassword}
                onChangeText={setNewPassword}
                secureTextEntry={!showNew}
                placeholder="Enter new password"
                placeholderTextColor={colors.mutedForeground}
                autoCapitalize="none"
                testID="input-new-password"
              />
              <TouchableOpacity style={s.eyeBtn} onPress={() => setShowNew(!showNew)}>
                <Ionicons name={showNew ? "eye-off" : "eye"} size={20} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>

            <Text style={s.label}>Confirm New Password</Text>
            <View style={[s.inputRow, { marginBottom: 24 }]}>
              <TextInput
                style={s.input}
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secureTextEntry={!showConfirm}
                placeholder="Re-enter new password"
                placeholderTextColor={colors.mutedForeground}
                autoCapitalize="none"
                testID="input-confirm-password"
              />
              <TouchableOpacity style={s.eyeBtn} onPress={() => setShowConfirm(!showConfirm)}>
                <Ionicons name={showConfirm ? "eye-off" : "eye"} size={20} color={colors.mutedForeground} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={[s.submitBtn, changePassword.isPending && { opacity: 0.65 }]}
              onPress={handleSubmit}
              disabled={changePassword.isPending}
              testID="btn-change-password-submit"
            >
              {changePassword.isPending ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={s.submitText}>Update Password</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity style={s.cancelBtn} onPress={handleClose}>
              <Text style={s.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
