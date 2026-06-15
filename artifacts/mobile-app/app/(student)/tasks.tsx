import { useGetStudentTasks, useCompleteTask, getGetStudentTasksQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import React from "react";
import { ActivityIndicator, Alert, FlatList, Platform, RefreshControl, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";

export default function StudentTasksScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const qc = useQueryClient();

  const { data: tasks, isLoading, refetch } = useGetStudentTasks({ query: { queryKey: getGetStudentTasksQueryKey() } });
  const complete = useCompleteTask();

  const sorted = (tasks ?? []).slice().sort((a, b) => {
    if (a.status === "completed" && b.status !== "completed") return 1;
    if (a.status !== "completed" && b.status === "completed") return -1;
    return new Date(a.dueDate ?? 0).getTime() - new Date(b.dueDate ?? 0).getTime();
  });

  const handleComplete = async (id: number) => {
    Alert.alert("Complete Task", "Mark this task as completed?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Complete",
        onPress: async () => {
          try {
            await complete.mutateAsync({ id });
            qc.invalidateQueries({ queryKey: getGetStudentTasksQueryKey() });
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          } catch (e: any) {
            Alert.alert("Error", e?.data?.error ?? "Failed.");
          }
        },
      },
    ]);
  };

  const pendingCount = (tasks ?? []).filter(t => t.status !== "completed").length;

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      paddingTop: topPad + 16,
      paddingHorizontal: 20,
      paddingBottom: 16,
      backgroundColor: colors.card,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 4,
      elevation: 2,
    },
    title: { fontSize: 22, fontFamily: "Inter_700Bold", color: colors.foreground },
    pendingBadge: { backgroundColor: colors.warning + "18", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4 },
    pendingText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.warning },
    card: {
      backgroundColor: colors.card,
      marginHorizontal: 14,
      marginTop: 10,
      borderRadius: colors.radius,
      padding: 16,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
      elevation: 1,
      overflow: "hidden",
    },
    taskTitle: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.foreground, marginBottom: 4 },
    taskDesc: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, lineHeight: 19 },
    dueBadge: { alignSelf: "flex-start", backgroundColor: colors.primary + "12", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, marginTop: 10, flexDirection: "row", alignItems: "center", gap: 5 },
    dueText: { fontSize: 12, fontFamily: "Inter_600SemiBold", color: colors.primary },
    statusRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 14 },
    badge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
    badgeText: { fontSize: 12, fontFamily: "Inter_600SemiBold" },
    completeBtn: {
      backgroundColor: colors.primary,
      borderRadius: 10,
      paddingHorizontal: 16,
      paddingVertical: 8,
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.2,
      shadowRadius: 4,
      elevation: 2,
    },
    completeBtnText: { color: "#fff", fontSize: 12, fontFamily: "Inter_600SemiBold" },
    empty: { alignItems: "center", paddingTop: 80, gap: 10 },
    emptyIconCircle: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.muted, justifyContent: "center", alignItems: "center", marginBottom: 4 },
    emptyText: { fontSize: 14, color: colors.mutedForeground, fontFamily: "Inter_400Regular" },
  });

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.title}>My Tasks</Text>
        {!isLoading && pendingCount > 0 && (
          <View style={s.pendingBadge}>
            <Text style={s.pendingText}>{pendingCount} pending</Text>
          </View>
        )}
      </View>

      {isLoading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={sorted}
          keyExtractor={(i) => String(i.id)}
          scrollEnabled
          contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 34 + 84 : 84 + insets.bottom, paddingTop: 6 }}
          refreshControl={<RefreshControl refreshing={isLoading} onRefresh={refetch} />}
          ListEmptyComponent={
            <View style={s.empty}>
              <View style={s.emptyIconCircle}>
                <Ionicons name="list-outline" size={32} color={colors.mutedForeground} />
              </View>
              <Text style={s.emptyText}>No tasks assigned to you</Text>
            </View>
          }
          renderItem={({ item }) => {
            const isDone = item.status === "completed";
            return (
              <View style={[s.card, isDone && { opacity: 0.6 }]} testID={`card-task-${item.id}`}>
                <View style={{ width: 4, position: "absolute", left: 0, top: 0, bottom: 0, backgroundColor: isDone ? colors.success : colors.primary, borderTopLeftRadius: colors.radius, borderBottomLeftRadius: colors.radius }} />
                <View style={{ paddingLeft: 10 }}>
                  <Text style={[s.taskTitle, isDone && { textDecorationLine: "line-through" }]}>{item.title}</Text>
                  {item.description ? <Text style={s.taskDesc}>{item.description}</Text> : null}
                  {item.dueDate && (
                    <View style={s.dueBadge}>
                      <Ionicons name="calendar-outline" size={12} color={colors.primary} />
                      <Text style={s.dueText}>Due {new Date(item.dueDate).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</Text>
                    </View>
                  )}
                  <View style={s.statusRow}>
                    <View style={[s.badge, { backgroundColor: isDone ? colors.success + "18" : colors.warning + "18" }]}>
                      <Text style={[s.badgeText, { color: isDone ? colors.success : colors.warning }]}>
                        {isDone ? "✓ Completed" : "Pending"}
                      </Text>
                    </View>
                    {!isDone && (
                      <TouchableOpacity style={s.completeBtn} onPress={() => handleComplete(item.id)} testID={`btn-complete-task-${item.id}`}>
                        <Ionicons name="checkmark" size={14} color="#fff" />
                        <Text style={s.completeBtnText}>Mark Done</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
              </View>
            );
          }}
        />
      )}
    </View>
  );
}
