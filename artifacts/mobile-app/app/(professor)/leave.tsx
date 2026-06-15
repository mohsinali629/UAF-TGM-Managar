import { useListLeaveRequests, useUpdateLeaveRequest, getListLeaveRequestsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import React, { useState } from "react";
import { ActivityIndicator, Alert, FlatList, Platform, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";

const AVATAR_COLORS = ["#3B82F6", "#10B981", "#8B5CF6", "#F59E0B", "#EF4444", "#06B6D4", "#84CC16", "#F97316"];
function getAvatarColor(name: string) {
  return AVATAR_COLORS[(name || "A").charCodeAt(0) % AVATAR_COLORS.length];
}

export default function LeaveScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const qc = useQueryClient();
  const [filter, setFilter] = useState<"pending" | "all">("pending");

  const { data: requests, isLoading, refetch } = useListLeaveRequests({ query: { queryKey: getListLeaveRequestsQueryKey() } });
  const update = useUpdateLeaveRequest();

  const filtered = (requests ?? []).filter((r) => filter === "all" || r.status === "pending");

  const handleUpdate = async (id: number, status: "accepted" | "rejected") => {
    try {
      await update.mutateAsync({ id, data: { status } });
      qc.invalidateQueries({ queryKey: getListLeaveRequestsQueryKey() });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e: any) {
      Alert.alert("Error", e?.data?.error ?? "Failed to update.");
    }
  };

  const STATUS_CONFIG: Record<string, { color: string; icon: string; label: string }> = {
    pending: { color: colors.warning, icon: "time-outline", label: "Pending" },
    accepted: { color: colors.success, icon: "checkmark-circle-outline", label: "Accepted" },
    rejected: { color: colors.destructive, icon: "close-circle-outline", label: "Rejected" },
  };

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      paddingTop: topPad + 16, paddingHorizontal: 20, paddingBottom: 16, backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.border,
      shadowColor: colors.shadow, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 2,
    },
    titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
    title: { fontSize: 22, fontFamily: "Inter_700Bold", color: colors.foreground },
    filterRow: { flexDirection: "row", gap: 8 },
    filterBtn: { paddingHorizontal: 18, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5 },
    filterBtnText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
    card: {
      backgroundColor: colors.card, marginHorizontal: 16, marginTop: 10, borderRadius: colors.radius, padding: 16, overflow: "hidden",
      shadowColor: colors.shadow, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 1,
    },
    cardTop: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 10 },
    avatar: { width: 40, height: 40, borderRadius: 20, justifyContent: "center", alignItems: "center" },
    avatarText: { fontSize: 16, fontFamily: "Inter_700Bold", color: "#fff" },
    studentName: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    agNum: { fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 1 },
    reasonBox: { backgroundColor: colors.muted, borderRadius: 10, padding: 12, marginBottom: 12 },
    reasonText: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.foreground, lineHeight: 20 },
    statusRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    statusBadge: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
    statusText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
    actionRow: { flexDirection: "row", gap: 10 },
    acceptBtn: { flex: 1, backgroundColor: colors.success, borderRadius: 10, height: 40, justifyContent: "center", alignItems: "center", flexDirection: "row", gap: 6, shadowColor: colors.success, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.2, shadowRadius: 4, elevation: 2 },
    rejectBtn: { flex: 1, backgroundColor: "transparent", borderRadius: 10, height: 40, justifyContent: "center", alignItems: "center", borderWidth: 1.5, borderColor: colors.destructive, flexDirection: "row", gap: 6 },
    emptyBox: { alignItems: "center", paddingTop: 80, gap: 10 },
    emptyIconCircle: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.muted, justifyContent: "center", alignItems: "center", marginBottom: 4 },
    emptyText: { fontSize: 14, color: colors.mutedForeground, fontFamily: "Inter_400Regular" },
  });

  return (
    <View style={s.container}>
      <View style={s.header}>
        <View style={s.titleRow}>
          <Text style={s.title}>Leave Requests</Text>
          {!isLoading && (
            <View style={{ backgroundColor: (requests ?? []).filter(r => r.status === "pending").length > 0 ? colors.warning + "18" : colors.muted, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4 }}>
              <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: (requests ?? []).filter(r => r.status === "pending").length > 0 ? colors.warning : colors.mutedForeground }}>
                {(requests ?? []).filter(r => r.status === "pending").length} pending
              </Text>
            </View>
          )}
        </View>
        <View style={s.filterRow}>
          {(["pending", "all"] as const).map((f) => (
            <TouchableOpacity
              key={f}
              style={[s.filterBtn, { backgroundColor: filter === f ? colors.primary : "transparent", borderColor: filter === f ? colors.primary : colors.border }]}
              onPress={() => setFilter(f)}
              testID={`btn-filter-${f}`}
            >
              <Text style={[s.filterBtnText, { color: filter === f ? "#fff" : colors.mutedForeground }]}>{f === "pending" ? "Pending" : "All"}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {isLoading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(i) => String(i.id)}
          scrollEnabled
          contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 34 + 84 : 84 + insets.bottom, paddingTop: 8 }}
          refreshControl={<RefreshControl refreshing={isLoading} onRefresh={refetch} />}
          ListEmptyComponent={
            <View style={s.emptyBox}>
              <View style={s.emptyIconCircle}>
                <Ionicons name="document-text-outline" size={32} color={colors.mutedForeground} />
              </View>
              <Text style={s.emptyText}>{filter === "pending" ? "No pending leave requests" : "No leave requests"}</Text>
            </View>
          }
          renderItem={({ item }) => {
            const cfg = STATUS_CONFIG[item.status] ?? STATUS_CONFIG.pending;
            return (
              <View style={s.card} testID={`card-leave-${item.id}`}>
                <View style={{ width: 4, position: "absolute", left: 0, top: 0, bottom: 0, backgroundColor: cfg.color, borderTopLeftRadius: colors.radius, borderBottomLeftRadius: colors.radius }} />
                <View style={{ paddingLeft: 10 }}>
                  <View style={s.cardTop}>
                    <View style={[s.avatar, { backgroundColor: getAvatarColor(item.studentName ?? "A") }]}>
                      <Text style={s.avatarText}>{(item.studentName ?? "S").charAt(0).toUpperCase()}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.studentName}>{item.studentName ?? "Student"}</Text>
                      <Text style={s.agNum}>{item.agNumber ?? ""}</Text>
                    </View>
                    <View style={[s.statusBadge, { backgroundColor: cfg.color + "18" }]}>
                      <Ionicons name={cfg.icon as any} size={13} color={cfg.color} />
                      <Text style={[s.statusText, { color: cfg.color }]}>{cfg.label}</Text>
                    </View>
                  </View>
                  <View style={s.reasonBox}>
                    <Text style={s.reasonText}>{item.reason}</Text>
                  </View>
                  {item.status === "pending" && (
                    <View style={s.actionRow}>
                      <TouchableOpacity style={s.acceptBtn} onPress={() => handleUpdate(item.id, "accepted")} testID={`btn-accept-leave-${item.id}`}>
                        <Ionicons name="checkmark" size={16} color="#fff" />
                        <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: "#fff" }}>Accept</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={s.rejectBtn} onPress={() => handleUpdate(item.id, "rejected")} testID={`btn-reject-leave-${item.id}`}>
                        <Ionicons name="close" size={16} color={colors.destructive} />
                        <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.destructive }}>Reject</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              </View>
            );
          }}
        />
      )}
    </View>
  );
}
