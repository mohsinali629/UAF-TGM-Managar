import { useGetStudentProfile, useListStudentLeaveRequests, useCreateLeaveRequest, getListStudentLeaveRequestsQueryKey } from "@workspace/api-client-react";
import { LinearGradient } from "expo-linear-gradient";
import { useQueryClient } from "@tanstack/react-query";
import React, { useState } from "react";
import { ChangePasswordModal } from "@/components/ChangePasswordModal";
import { ActivityIndicator, Alert, FlatList, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";
import { useRouter } from "expo-router";

const STATUS_CONFIG: Record<string, { color: string; label: string; icon: string }> = {
  pending: { color: "#D97706", label: "Pending", icon: "time-outline" },
  accepted: { color: "#16A34A", label: "Accepted", icon: "checkmark-circle-outline" },
  rejected: { color: "#DC2626", label: "Rejected", icon: "close-circle-outline" },
};

export default function StudentProfileScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const { user, signOut } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();

  const { data: profile } = useGetStudentProfile();
  const { data: leaveRequests, isLoading: lrLoading, refetch: refetchLR } = useListStudentLeaveRequests({ query: { queryKey: getListStudentLeaveRequestsQueryKey() } });
  const createLeave = useCreateLeaveRequest();

  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [reason, setReason] = useState("");
  const [submittingLeave, setSubmittingLeave] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);

  const handleLeaveSubmit = async () => {
    if (!reason.trim()) { Alert.alert("Required", "Please enter a reason."); return; }
    setSubmittingLeave(true);
    try {
      await createLeave.mutateAsync({ data: { reason: reason.trim() } });
      qc.invalidateQueries({ queryKey: getListStudentLeaveRequestsQueryKey() });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setShowLeaveModal(false);
      setReason("");
      Alert.alert("Submitted", "Your leave request has been sent.");
    } catch (e: any) {
      Alert.alert("Error", e?.data?.error ?? "Failed to submit.");
    } finally {
      setSubmittingLeave(false);
    }
  };

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    avatarCircle: { width: 84, height: 84, borderRadius: 42, backgroundColor: "rgba(255,255,255,0.22)", justifyContent: "center", alignItems: "center", borderWidth: 3, borderColor: "rgba(255,255,255,0.4)", marginBottom: 14 },
    avatarText: { fontSize: 34, fontFamily: "Inter_700Bold", color: "#fff" },
    heroName: { fontSize: 22, fontFamily: "Inter_700Bold", color: "#fff" },
    heroSub: { fontSize: 13, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.75)", marginTop: 5 },
    section: { marginTop: 24, paddingHorizontal: 20 },
    sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
    sectionTitle: { fontSize: 13, fontFamily: "Inter_700Bold", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 0.8 },
    addBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.primary, justifyContent: "center", alignItems: "center", shadowColor: colors.primary, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 5, elevation: 3 },
    infoCard: {
      backgroundColor: colors.card,
      borderRadius: colors.radius,
      overflow: "hidden",
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
      elevation: 2,
    },
    infoRow: { flexDirection: "row", alignItems: "center", gap: 14, padding: 16 },
    infoIconBox: { width: 36, height: 36, borderRadius: 10, justifyContent: "center", alignItems: "center" },
    infoLabel: { fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground },
    infoValue: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.foreground, marginTop: 1 },
    separator: { height: 1, backgroundColor: colors.border, marginLeft: 66 },
    lrCard: {
      backgroundColor: colors.card,
      borderRadius: colors.radius,
      padding: 14,
      marginBottom: 10,
      overflow: "hidden",
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
      elevation: 1,
    },
    lrReason: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.foreground, lineHeight: 19, marginBottom: 10 },
    lrBadge: { alignSelf: "flex-start", paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, flexDirection: "row", alignItems: "center", gap: 5 },
    lrBadgeText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
    signOutBtn: { backgroundColor: colors.destructive + "12", borderRadius: colors.radius, height: 54, justifyContent: "center", alignItems: "center", marginHorizontal: 20, marginTop: 24, marginBottom: 10, borderWidth: 1.5, borderColor: colors.destructive + "40", flexDirection: "row", gap: 10 },
    signOutText: { color: colors.destructive, fontSize: 15, fontFamily: "Inter_600SemiBold" },
    emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", color: colors.mutedForeground, textAlign: "center", paddingVertical: 12 },
    sheet: { backgroundColor: colors.card, borderTopLeftRadius: colors.radius, borderTopRightRadius: colors.radius, padding: 28, paddingBottom: insets.bottom + 28 },
    handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: "center", marginBottom: 20 },
    sheetTitle: { fontSize: 20, fontFamily: "Inter_700Bold", color: colors.foreground, marginBottom: 4 },
    sheetSub: { fontSize: 14, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginBottom: 20, lineHeight: 20 },
    textArea: { backgroundColor: colors.muted, borderRadius: colors.radius, padding: 14, height: 100, fontSize: 14, fontFamily: "Inter_400Regular", color: colors.foreground, textAlignVertical: "top", borderWidth: 1, borderColor: colors.border, marginBottom: 20 },
    submitBtn: { backgroundColor: colors.primary, borderRadius: colors.radius, height: 54, justifyContent: "center", alignItems: "center", shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 8, elevation: 4 },
    cancelBtn: { height: 44, justifyContent: "center", alignItems: "center", marginTop: 6 },
  });

  const INFO_ROWS = [
    { icon: "card-outline", color: colors.primary, label: "AG Number", value: profile?.agNumber ?? "—" },
    { icon: "school-outline", color: "#8B5CF6", label: "Degree", value: profile?.degree ?? "—" },
    { icon: "layers-outline", color: "#10B981", label: "Semester", value: profile?.semester ? String(profile.semester) : "—" },
    { icon: "mail-outline", color: "#F59E0B", label: "Email", value: profile?.email ?? user?.email ?? "—" },
  ];

  return (
    <View style={s.container}>
      <ScrollView contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 34 + 84 : 84 + insets.bottom }}>
        <LinearGradient
          colors={[colors.primaryDark ?? "#1D4ED8", colors.primary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ paddingTop: topPad + 20, paddingHorizontal: 20, paddingBottom: 32, alignItems: "center" }}
        >
          <View style={s.avatarCircle}>
            <Text style={s.avatarText}>{(user?.name ?? "S").charAt(0).toUpperCase()}</Text>
          </View>
          <Text style={s.heroName}>{user?.name ?? profile?.name}</Text>
          <Text style={s.heroSub}>{profile?.agNumber} · Semester {profile?.semester}</Text>
        </LinearGradient>

        <View style={s.section}>
          <Text style={[s.sectionTitle, { marginBottom: 14 }]}>My Info</Text>
          <View style={s.infoCard}>
            {INFO_ROWS.map((row, idx) => (
              <React.Fragment key={row.label}>
                <View style={s.infoRow}>
                  <View style={[s.infoIconBox, { backgroundColor: row.color + "14" }]}>
                    <Ionicons name={row.icon as any} size={17} color={row.color} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.infoLabel}>{row.label}</Text>
                    <Text style={s.infoValue}>{row.value}</Text>
                  </View>
                </View>
                {idx < INFO_ROWS.length - 1 && <View style={s.separator} />}
              </React.Fragment>
            ))}
          </View>
        </View>

        <View style={s.section}>
          <View style={s.sectionHeader}>
            <Text style={s.sectionTitle}>Leave Requests</Text>
            <TouchableOpacity style={s.addBtn} onPress={() => setShowLeaveModal(true)} testID="btn-new-leave">
              <Ionicons name="add" size={18} color="#fff" />
            </TouchableOpacity>
          </View>
          {lrLoading ? (
            <ActivityIndicator color={colors.primary} />
          ) : (leaveRequests ?? []).length === 0 ? (
            <Text style={s.emptyText}>No leave requests submitted</Text>
          ) : (
            (leaveRequests ?? []).slice().reverse().map((lr: any) => {
              const cfg = STATUS_CONFIG[lr.status] ?? STATUS_CONFIG.pending;
              return (
                <View key={lr.id} style={s.lrCard} testID={`card-leave-${lr.id}`}>
                  <View style={{ width: 4, position: "absolute", left: 0, top: 0, bottom: 0, backgroundColor: cfg.color, borderTopLeftRadius: colors.radius, borderBottomLeftRadius: colors.radius }} />
                  <View style={{ paddingLeft: 10 }}>
                    <Text style={s.lrReason}>{lr.reason}</Text>
                    <View style={[s.lrBadge, { backgroundColor: cfg.color + "14" }]}>
                      <Ionicons name={cfg.icon as any} size={13} color={cfg.color} />
                      <Text style={[s.lrBadgeText, { color: cfg.color }]}>{cfg.label}</Text>
                    </View>
                  </View>
                </View>
              );
            })
          )}
        </View>

        <TouchableOpacity
          style={{
            backgroundColor: colors.primary + "10",
            borderRadius: colors.radius,
            height: 54,
            justifyContent: "center",
            alignItems: "center",
            marginHorizontal: 20,
            marginTop: 12,
            borderWidth: 1.5,
            borderColor: colors.primary + "35",
            flexDirection: "row",
            gap: 10,
          }}
          onPress={() => setShowPasswordModal(true)}
          testID="btn-change-password"
        >
          <Ionicons name="lock-closed-outline" size={20} color={colors.primary} />
          <Text style={{ color: colors.primary, fontSize: 15, fontFamily: "Inter_600SemiBold" }}>Change Password</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={s.signOutBtn}
          onPress={() => Alert.alert("Sign Out", "Are you sure?", [
            { text: "Cancel", style: "cancel" },
            { text: "Sign Out", style: "destructive", onPress: async () => { await signOut(); router.replace("/login"); } },
          ])}
          testID="btn-sign-out"
        >
          <Ionicons name="log-out-outline" size={20} color={colors.destructive} />
          <Text style={s.signOutText}>Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>

      <ChangePasswordModal visible={showPasswordModal} onClose={() => setShowPasswordModal(false)} />

      <Modal visible={showLeaveModal} transparent animationType="slide" onRequestClose={() => setShowLeaveModal(false)}>
        <KeyboardAvoidingView style={{ flex: 1, justifyContent: "flex-end" }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" }}>
            <View style={s.sheet}>
              <View style={s.handle} />
              <Text style={s.sheetTitle}>Request Leave</Text>
              <Text style={s.sheetSub}>Explain your reason for requesting absence approval from your professor.</Text>
              <TextInput
                style={s.textArea}
                value={reason}
                onChangeText={setReason}
                placeholder="Enter your reason..."
                placeholderTextColor={colors.mutedForeground}
                multiline
                testID="input-leave-reason"
              />
              <TouchableOpacity
                style={[s.submitBtn, submittingLeave && { opacity: 0.65 }]}
                onPress={handleLeaveSubmit}
                disabled={submittingLeave}
                testID="btn-submit-leave"
              >
                {submittingLeave ? <ActivityIndicator color="#fff" /> : <Text style={{ color: "#fff", fontSize: 16, fontFamily: "Inter_700Bold" }}>Submit Request</Text>}
              </TouchableOpacity>
              <TouchableOpacity style={s.cancelBtn} onPress={() => setShowLeaveModal(false)}>
                <Text style={{ color: colors.mutedForeground, fontSize: 15, fontFamily: "Inter_400Regular" }}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
