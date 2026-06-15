import { useGetStudentProfile, useGetStudentTgmInfo, useGetStudentAttendance, useGetStudentNotifications } from "@workspace/api-client-react";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect } from "react";
import { ActivityIndicator, Platform, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";
import { useAuth } from "@/context/AuthContext";
import { useRouter } from "expo-router";

const COMMITTEE_ROLES = ["president", "vice_president", "general_secretary"];

const NOTIF_ICON: Record<string, string> = {
  general: "megaphone-outline",
  venue_change: "location-outline",
  time_update: "time-outline",
  reminder: "alarm-outline",
};

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

function AttendanceRing({ rate }: { rate: number }) {
  const colors = useColors();
  const color = rate >= 75 ? colors.success : rate >= 51 ? colors.warning : colors.destructive;
  return (
    <View style={{ alignItems: "center" }}>
      <View style={{
        width: 108,
        height: 108,
        borderRadius: 54,
        borderWidth: 10,
        borderColor: color,
        backgroundColor: color + "10",
        justifyContent: "center",
        alignItems: "center",
      }}>
        <Text style={{ fontSize: 26, fontFamily: "Inter_700Bold", color }}>{rate.toFixed(0)}%</Text>
        <Text style={{ fontSize: 10, fontFamily: "Inter_600SemiBold", color, marginTop: 1, letterSpacing: 0.5 }}>RATE</Text>
      </View>
      <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 10 }}>Attendance Rate</Text>
    </View>
  );
}

export default function StudentHomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user, refreshUser } = useAuth();
  const router = useRouter();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const { data: profile } = useGetStudentProfile();
  const { data: tgmInfo, isLoading: tgmLoading } = useGetStudentTgmInfo();
  const { data: attendance, refetch, isLoading: attLoading } = useGetStudentAttendance();
  const { data: notifications } = useGetStudentNotifications();

  // Sync committeeRole from profile into AuthContext
  useEffect(() => {
    if (profile && user) {
      const incoming = (profile as any).committeeRole ?? null;
      if (incoming !== (user.committeeRole ?? null)) {
        refreshUser({ ...user, committeeRole: incoming });
      }
    }
  }, [profile]);

  const totalSessions = attendance?.length ?? 0;
  const present = (attendance ?? []).filter(a => a.status === "present").length;
  const absent = (attendance ?? []).filter(a => a.status === "absent").length;
  const rate = totalSessions > 0 ? (present / totalSessions) * 100 : 0;

  const recentNotifications = (notifications ?? []).slice().reverse().slice(0, 3);

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    section: { marginTop: 24, paddingHorizontal: 20 },
    sectionTitle: { fontSize: 17, fontFamily: "Inter_700Bold", color: colors.foreground, marginBottom: 14 },
    card: {
      backgroundColor: colors.card,
      borderRadius: colors.radius,
      padding: 18,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.07,
      shadowRadius: 8,
      elevation: 2,
    },
    attendanceCard: {
      backgroundColor: colors.card,
      borderRadius: colors.radius,
      padding: 20,
      flexDirection: "row",
      alignItems: "center",
      gap: 24,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.07,
      shadowRadius: 8,
      elevation: 2,
    },
    statCol: { flex: 1, gap: 16 },
    statChip: { borderRadius: 12, padding: 12 },
    statNum: { fontSize: 26, fontFamily: "Inter_700Bold" },
    statLabel: { fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 2 },
    tgmIconBox: { width: 48, height: 48, borderRadius: 14, backgroundColor: colors.primary + "14", justifyContent: "center", alignItems: "center" },
    tgmCode: { fontSize: 20, fontFamily: "Inter_700Bold", color: colors.foreground },
    tgmSub: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 2 },
    divider: { height: 1, backgroundColor: colors.border, marginVertical: 12 },
    infoRow: { flexDirection: "row", justifyContent: "space-between", marginBottom: 8 },
    infoLabel: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground },
    infoValue: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    notifCard: {
      backgroundColor: colors.card,
      borderRadius: colors.radius,
      padding: 14,
      marginBottom: 10,
      flexDirection: "row",
      gap: 12,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
      elevation: 1,
    },
    notifIconBox: { width: 38, height: 38, borderRadius: 10, backgroundColor: colors.primary + "14", justifyContent: "center", alignItems: "center" },
    notifTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    notifMsg: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 3, lineHeight: 18 },
    emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", color: colors.mutedForeground, textAlign: "center", paddingVertical: 12 },
  });

  return (
    <View style={s.container}>
      <LinearGradient
        colors={[colors.primaryDark ?? "#1D4ED8", colors.primary]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ paddingTop: topPad + 16, paddingHorizontal: 20, paddingBottom: 24 }}
      >
        <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.75)" }}>
          {getGreeting()},
        </Text>
        <Text style={{ fontSize: 24, fontFamily: "Inter_700Bold", color: "#fff", marginTop: 2 }}>
          {user?.name ?? profile?.name ?? "Student"}
        </Text>
        {profile?.agNumber && (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 }}>
            <View style={{ backgroundColor: "rgba(255,255,255,0.2)", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4 }}>
              <Text style={{ color: "#fff", fontSize: 13, fontFamily: "Inter_600SemiBold" }}>{profile.agNumber}</Text>
            </View>
            {profile.semester && (
              <Text style={{ color: "rgba(255,255,255,0.7)", fontSize: 12, fontFamily: "Inter_400Regular" }}>
                · Semester {profile.semester}
              </Text>
            )}
          </View>
        )}
      </LinearGradient>

      <ScrollView
        refreshControl={<RefreshControl refreshing={attLoading} onRefresh={refetch} />}
        contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 34 + 84 : 84 + insets.bottom }}
      >
        <View style={s.section}>
          <Text style={s.sectionTitle}>My Attendance</Text>
          <View style={s.attendanceCard}>
            <AttendanceRing rate={rate} />
            <View style={s.statCol}>
              <View style={[s.statChip, { backgroundColor: colors.success + "14" }]}>
                <Text style={[s.statNum, { color: colors.success }]}>{present}</Text>
                <Text style={s.statLabel}>Present</Text>
              </View>
              <View style={[s.statChip, { backgroundColor: colors.destructive + "14" }]}>
                <Text style={[s.statNum, { color: colors.destructive }]}>{absent}</Text>
                <Text style={s.statLabel}>Absent</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={s.section}>
          <Text style={s.sectionTitle}>TGM Info</Text>
          {tgmLoading ? (
            <ActivityIndicator color={colors.primary} />
          ) : tgmInfo ? (
            <View style={s.card}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 14, marginBottom: 14 }}>
                <View style={s.tgmIconBox}>
                  <Ionicons name="school" size={24} color={colors.primary} />
                </View>
                <View>
                  <Text style={s.tgmCode}>{tgmInfo.tgmCode}</Text>
                  <Text style={s.tgmSub}>{tgmInfo.day?.charAt(0).toUpperCase()}{tgmInfo.day?.slice(1)} · {tgmInfo.time}</Text>
                </View>
              </View>
              <View style={s.divider} />
              <View style={s.infoRow}><Text style={s.infoLabel}>Venue</Text><Text style={s.infoValue}>{tgmInfo.venue}</Text></View>
              <View style={s.infoRow}><Text style={s.infoLabel}>Lecturer</Text><Text style={s.infoValue}>{tgmInfo.professorName ?? "—"}</Text></View>
              {tgmInfo.presidentName && (
                <View style={s.infoRow}><Text style={s.infoLabel}>President</Text><Text style={s.infoValue}>{tgmInfo.presidentName}</Text></View>
              )}
            </View>
          ) : (
            <Text style={s.emptyText}>No TGM info available</Text>
          )}
        </View>

        {user?.committeeRole && COMMITTEE_ROLES.includes(user.committeeRole) && (
          <View style={s.section}>
            <Text style={s.sectionTitle}>Committee Access</Text>
            <TouchableOpacity
              style={{
                backgroundColor: colors.card,
                borderRadius: colors.radius,
                padding: 18,
                flexDirection: "row",
                alignItems: "center",
                gap: 14,
                shadowColor: colors.shadow,
                shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.07,
                shadowRadius: 8,
                elevation: 2,
                borderLeftWidth: 4,
                borderLeftColor: colors.primary,
              }}
              onPress={() => router.push("/(student)/committee-sessions")}
              testID="btn-committee-attendance"
            >
              <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: colors.primary + "14", justifyContent: "center", alignItems: "center" }}>
                <Ionicons name="people" size={22} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>Manage Attendance</Text>
                <Text style={{ fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 2 }}>
                  {user.committeeRole.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase())} · Tap to manage sessions
                </Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>
        )}

        <View style={s.section}>
          <Text style={s.sectionTitle}>Recent Notifications</Text>
          {recentNotifications.length === 0 ? (
            <Text style={s.emptyText}>No notifications</Text>
          ) : (
            recentNotifications.map((n: any) => (
              <View key={n.id} style={s.notifCard}>
                <View style={s.notifIconBox}>
                  <Ionicons name={(NOTIF_ICON[n.type] ?? "notifications-outline") as any} size={18} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.notifTitle}>{n.title}</Text>
                  <Text style={s.notifMsg}>{n.message}</Text>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}
