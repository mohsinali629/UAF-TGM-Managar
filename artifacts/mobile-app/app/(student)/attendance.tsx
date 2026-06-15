import { useGetStudentAttendance } from "@workspace/api-client-react";
import React from "react";
import { ActivityIndicator, FlatList, Platform, RefreshControl, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";

const STATUS_CONFIG: Record<string, { icon: string; color: string; label: string; bg: string }> = {
  present: { icon: "checkmark-circle", color: "#16A34A", bg: "#16A34A18", label: "Present" },
  absent: { icon: "close-circle", color: "#DC2626", bg: "#DC262618", label: "Absent" },
  leave: { icon: "time", color: "#D97706", bg: "#D9770618", label: "Leave" },
};

export default function StudentAttendanceScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const { data: attendance, isLoading, refetch } = useGetStudentAttendance();

  const sorted = (attendance ?? []).slice().sort((a, b) => new Date(b.sessionDate).getTime() - new Date(a.sessionDate).getTime());
  const total = sorted.length;
  const present = sorted.filter((a) => a.status === "present").length;
  const absent = sorted.filter((a) => a.status === "absent").length;
  const leave = sorted.filter((a) => a.status === "leave").length;
  const rate = total > 0 ? ((present / total) * 100).toFixed(1) : "0.0";

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      paddingTop: topPad + 16,
      paddingHorizontal: 20,
      paddingBottom: 16,
      backgroundColor: colors.card,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 4,
      elevation: 2,
    },
    title: { fontSize: 22, fontFamily: "Inter_700Bold", color: colors.foreground },
    statsRow: { flexDirection: "row", paddingHorizontal: 14, paddingVertical: 14, gap: 10 },
    stat: {
      flex: 1,
      backgroundColor: colors.card,
      borderRadius: colors.radius,
      padding: 14,
      alignItems: "center",
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
      elevation: 1,
    },
    statNum: { fontSize: 22, fontFamily: "Inter_700Bold" },
    statLabel: { fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 3 },
    item: {
      backgroundColor: colors.card,
      marginHorizontal: 14,
      marginBottom: 8,
      borderRadius: colors.radius,
      padding: 14,
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 3,
      elevation: 1,
      overflow: "hidden",
    },
    iconBox: { width: 40, height: 40, borderRadius: 12, justifyContent: "center", alignItems: "center" },
    date: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.foreground, flex: 1 },
    statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
    statusText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
    empty: { alignItems: "center", paddingTop: 80, gap: 10 },
    emptyIconCircle: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.muted, justifyContent: "center", alignItems: "center", marginBottom: 4 },
    emptyText: { fontSize: 14, color: colors.mutedForeground, fontFamily: "Inter_400Regular" },
  });

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.title}>Attendance History</Text>
      </View>

      {isLoading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={sorted}
          keyExtractor={(i) => String(i.sessionId)}
          scrollEnabled
          ListHeaderComponent={
            <View style={s.statsRow}>
              <View style={s.stat}>
                <Text style={[s.statNum, { color: colors.primary }]}>{rate}%</Text>
                <Text style={s.statLabel}>Rate</Text>
              </View>
              <View style={s.stat}>
                <Text style={[s.statNum, { color: STATUS_CONFIG.present.color }]}>{present}</Text>
                <Text style={s.statLabel}>Present</Text>
              </View>
              <View style={s.stat}>
                <Text style={[s.statNum, { color: STATUS_CONFIG.absent.color }]}>{absent}</Text>
                <Text style={s.statLabel}>Absent</Text>
              </View>
              <View style={s.stat}>
                <Text style={[s.statNum, { color: STATUS_CONFIG.leave.color }]}>{leave}</Text>
                <Text style={s.statLabel}>Leave</Text>
              </View>
            </View>
          }
          contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 34 + 84 : 84 + insets.bottom }}
          refreshControl={<RefreshControl refreshing={isLoading} onRefresh={refetch} />}
          ListEmptyComponent={
            <View style={s.empty}>
              <View style={s.emptyIconCircle}>
                <Ionicons name="calendar-outline" size={32} color={colors.mutedForeground} />
              </View>
              <Text style={s.emptyText}>No attendance records yet</Text>
            </View>
          }
          renderItem={({ item }) => {
            const meta = STATUS_CONFIG[item.status] ?? STATUS_CONFIG.absent;
            const d = new Date(item.sessionDate);
            return (
              <View style={s.item}>
                <View style={{ width: 4, position: "absolute", left: 0, top: 0, bottom: 0, backgroundColor: meta.color, borderTopLeftRadius: colors.radius, borderBottomLeftRadius: colors.radius }} />
                <View style={[s.iconBox, { backgroundColor: meta.bg, marginLeft: 8 }]}>
                  <Ionicons name={meta.icon as any} size={20} color={meta.color} />
                </View>
                <Text style={s.date}>
                  {d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
                </Text>
                <View style={[s.statusBadge, { backgroundColor: meta.bg }]}>
                  <Text style={[s.statusText, { color: meta.color }]}>{meta.label}</Text>
                </View>
              </View>
            );
          }}
        />
      )}
    </View>
  );
}
