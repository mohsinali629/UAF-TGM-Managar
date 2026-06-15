import {
  useListSessions,
  getListSessionsQueryKey,
  useListStudents,
  getListStudentsQueryKey,
  useGetTgm,
  getGetTgmQueryKey,
} from "@workspace/api-client-react";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React from "react";
import {
  ActivityIndicator,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";

function StatCard({
  label,
  value,
  icon,
  color,
}: {
  label: string;
  value: string | number;
  icon: string;
  color: string;
}) {
  const colors = useColors();
  return (
    <View
      style={{
        flex: 1,
        backgroundColor: colors.card,
        borderRadius: colors.radius,
        padding: 16,
        minWidth: 100,
        shadowColor: colors.shadow,
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.07,
        shadowRadius: 8,
        elevation: 2,
      }}
    >
      <View
        style={{
          width: 38,
          height: 38,
          borderRadius: 10,
          backgroundColor: color + "18",
          justifyContent: "center",
          alignItems: "center",
          marginBottom: 12,
        }}
      >
        <Ionicons name={icon as any} size={19} color={color} />
      </View>
      <Text
        style={{
          fontSize: 24,
          fontFamily: "Inter_700Bold",
          color: colors.foreground,
          lineHeight: 28,
        }}
      >
        {value}
      </Text>
      <Text
        style={{
          fontSize: 12,
          fontFamily: "Inter_500Medium" as any,
          color: colors.mutedForeground,
          marginTop: 2,
        }}
      >
        {label}
      </Text>
    </View>
  );
}

function InfoRow({ icon, label, value }: { icon: string; label: string; value: string }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 9 }}>
      <View style={{ width: 34, height: 34, borderRadius: 9, backgroundColor: colors.primary + "14", justifyContent: "center", alignItems: "center" }}>
        <Ionicons name={icon as any} size={16} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginBottom: 1 }}>{label}</Text>
        <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>{value || "—"}</Text>
      </View>
    </View>
  );
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function ProfessorHomeScreen() {
  const colors = useColors();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const {
    data: sessions,
    isLoading: sessionsLoading,
    refetch,
  } = useListSessions(undefined, {
    query: { queryKey: getListSessionsQueryKey() },
  });
  const { data: students } = useListStudents({ query: { queryKey: getListStudentsQueryKey() } });
  const { data: tgmInfo } = useGetTgm(user?.tgmId ?? 0, {
    query: { enabled: !!user?.tgmId, queryKey: getGetTgmQueryKey(user?.tgmId ?? 0) },
  });

  const recentSessions =
    sessions
      ?.slice()
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      )
      .slice(0, 5) ?? [];

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    section: { paddingHorizontal: 20, marginTop: 24 },
    sectionTitle: {
      fontSize: 17,
      fontFamily: "Inter_700Bold",
      color: colors.foreground,
      marginBottom: 14,
    },
    statsRow: { flexDirection: "row", gap: 12 },
    tgmCard: {
      backgroundColor: colors.card,
      borderRadius: colors.radius,
      padding: 18,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.07,
      shadowRadius: 8,
      elevation: 2,
    },
    tgmHeader: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 14,
      gap: 14,
    },
    tgmIconBox: {
      width: 48,
      height: 48,
      borderRadius: 14,
      backgroundColor: colors.primary + "18",
      justifyContent: "center",
      alignItems: "center",
    },
    tgmCode: { fontSize: 20, fontFamily: "Inter_700Bold", color: colors.foreground },
    tgmSub: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 2 },
    sessionCard: {
      backgroundColor: colors.card,
      borderRadius: colors.radius,
      padding: 16,
      marginBottom: 10,
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
      elevation: 1,
      overflow: "hidden",
    },
    sessionDate: {
      fontSize: 14,
      fontFamily: "Inter_600SemiBold",
      color: colors.foreground,
    },
    sessionSub: {
      fontSize: 12,
      fontFamily: "Inter_400Regular",
      color: colors.mutedForeground,
      marginTop: 2,
    },
    sessionBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
    emptyBox: { alignItems: "center", paddingVertical: 40, gap: 10 },
    emptyIconCircle: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.muted, justifyContent: "center", alignItems: "center", marginBottom: 4 },
    emptyText: {
      fontSize: 14,
      fontFamily: "Inter_400Regular",
      color: colors.mutedForeground,
    },
    fabArea: {
      paddingHorizontal: 20,
      paddingBottom: insets.bottom + 16,
      paddingTop: 12,
      backgroundColor: colors.background,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    fab: {
      backgroundColor: colors.primary,
      borderRadius: colors.radius,
      height: 54,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.3,
      shadowRadius: 10,
      elevation: 5,
    },
    fabText: { color: "#fff", fontSize: 15, fontFamily: "Inter_700Bold" },
  });

  return (
    <View style={s.container}>
      <LinearGradient
        colors={[colors.primaryDark ?? "#1D4ED8", colors.primary]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ paddingTop: topPad + 16, paddingHorizontal: 20, paddingBottom: 24 }}
      >
        <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.7)" }}>
          {getGreeting()},
        </Text>
        <Text style={{ fontSize: 24, fontFamily: "Inter_700Bold", color: "#fff", marginTop: 2 }}>
          {user?.name ?? "Professor"}
        </Text>
        {tgmInfo && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 }}>
            <View style={{ backgroundColor: "rgba(255,255,255,0.2)", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 }}>
              <Text style={{ color: "#fff", fontSize: 13, fontFamily: "Inter_600SemiBold" }}>{tgmInfo.code}</Text>
            </View>
            <Text style={{ color: "rgba(255,255,255,0.7)", fontSize: 12, fontFamily: "Inter_400Regular" }}>
              · {tgmInfo.day?.charAt(0).toUpperCase()}{tgmInfo.day?.slice(1)}, {tgmInfo.time}
            </Text>
          </View>
        )}
      </LinearGradient>

      <ScrollView
        refreshControl={
          <RefreshControl refreshing={sessionsLoading} onRefresh={refetch} />
        }
        contentContainerStyle={{
          paddingBottom: Platform.OS === "web" ? 34 : 16,
        }}
      >
        <View style={s.section}>
          <Text style={s.sectionTitle}>Overview</Text>
          <View style={s.statsRow}>
            <StatCard
              label="Sessions"
              value={sessions?.length ?? 0}
              icon="calendar"
              color={colors.primary}
            />
            <StatCard
              label="Submitted"
              value={
                sessions?.filter((s) => s.status === "submitted").length ?? 0
              }
              icon="checkmark-circle"
              color={colors.success}
            />
            <StatCard
              label="Students"
              value={students?.length ?? 0}
              icon="people"
              color="#8b5cf6"
            />
          </View>
        </View>

        {tgmInfo && (
          <View style={s.section}>
            <Text style={s.sectionTitle}>TGM Details</Text>
            <View style={s.tgmCard}>
              <View style={s.tgmHeader}>
                <View style={s.tgmIconBox}>
                  <Ionicons name="school" size={24} color={colors.primary} />
                </View>
                <View>
                  <Text style={s.tgmCode}>{tgmInfo.code}</Text>
                  <Text style={s.tgmSub}>{students?.length ?? 0} students enrolled</Text>
                </View>
              </View>
              <View style={{ height: 1, backgroundColor: colors.border, marginBottom: 4 }} />
              <InfoRow icon="location-outline" label="Venue" value={tgmInfo.venue ?? "—"} />
              <View style={{ height: 1, backgroundColor: colors.border }} />
              <InfoRow icon="time-outline" label="Meeting Time" value={tgmInfo.time ?? "—"} />
              <View style={{ height: 1, backgroundColor: colors.border }} />
              <InfoRow icon="calendar-outline" label="Meeting Day" value={tgmInfo.day ? tgmInfo.day.charAt(0).toUpperCase() + tgmInfo.day.slice(1) : "—"} />
            </View>
          </View>
        )}

        <View style={s.section}>
          <Text style={s.sectionTitle}>Recent Sessions</Text>
          {sessionsLoading ? (
            <ActivityIndicator color={colors.primary} />
          ) : recentSessions.length === 0 ? (
            <View style={s.emptyBox}>
              <View style={s.emptyIconCircle}>
                <Ionicons name="calendar-outline" size={28} color={colors.mutedForeground} />
              </View>
              <Text style={s.emptyText}>No sessions yet. Create one below.</Text>
            </View>
          ) : (
            recentSessions.map((session) => {
              const isSubmitted = session.status === "submitted";
              return (
                <TouchableOpacity
                  key={session.id}
                  style={s.sessionCard}
                  onPress={() => router.push(`/(professor)/session/${session.id}`)}
                  testID={`card-session-${session.id}`}
                >
                  <View style={{ width: 4, position: "absolute", left: 0, top: 0, bottom: 0, borderTopLeftRadius: colors.radius, borderBottomLeftRadius: colors.radius, backgroundColor: isSubmitted ? colors.success : colors.warning }} />
                  <View style={{ paddingLeft: 10, flex: 1 }}>
                    <Text style={s.sessionDate}>
                      {new Date(session.sessionDate).toLocaleDateString("en-GB", {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                      })}
                    </Text>
                    <Text style={s.sessionSub}>
                      {(session.presentCount ?? 0) + (session.absentCount ?? 0) + (session.leaveCount ?? 0)}{" "}
                      students recorded
                    </Text>
                  </View>
                  <View
                    style={[
                      s.sessionBadge,
                      {
                        backgroundColor: isSubmitted ? colors.success + "18" : colors.warning + "18",
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontFamily: "Inter_600SemiBold",
                        color: isSubmitted ? colors.success : colors.warning,
                      }}
                    >
                      {isSubmitted ? "Submitted" : "Open"}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
                </TouchableOpacity>
              );
            })
          )}
        </View>

        <View style={{ height: 16 }} />
      </ScrollView>

      <View style={s.fabArea}>
        <TouchableOpacity
          style={s.fab}
          onPress={() => router.push("/(professor)/sessions")}
          testID="btn-go-sessions"
        >
          <Ionicons name="add-circle-outline" size={22} color="#fff" />
          <Text style={s.fabText}>Start New Session</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
