import { useGetStudentFines } from "@workspace/api-client-react";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import { ActivityIndicator, Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";

function InfoRow({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 12 }}>
      <Text style={{ fontSize: 14, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>{label}</Text>
      <Text style={{ fontSize: 14, fontFamily: bold ? "Inter_700Bold" : "Inter_600SemiBold", color: bold ? colors.primary : colors.foreground }}>{value}</Text>
    </View>
  );
}

export default function StudentFinesScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const { data: fines, isLoading, refetch } = useGetStudentFines();

  const hasFines = (fines?.totalFine ?? 0) > 0;

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      paddingTop: topPad + 16, paddingHorizontal: 20, paddingBottom: 16, backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.border,
      shadowColor: colors.shadow, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 2,
    },
    title: { fontSize: 22, fontFamily: "Inter_700Bold", color: colors.foreground },
    totalCard: { borderRadius: colors.radius, overflow: "hidden", margin: 20, shadowColor: colors.primary, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.3, shadowRadius: 16, elevation: 8 },
    totalInner: { padding: 28, alignItems: "center" },
    totalLabel: { fontSize: 13, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.8)", marginBottom: 10 },
    totalAmount: { fontSize: 48, fontFamily: "Inter_700Bold", color: "#fff" },
    totalSub: { fontSize: 14, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.7)", marginTop: 8 },
    breakdownCard: {
      backgroundColor: colors.card, marginHorizontal: 20, borderRadius: colors.radius, paddingHorizontal: 18, overflow: "hidden",
      shadowColor: colors.shadow, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 8, elevation: 2,
    },
    divider: { height: 1, backgroundColor: colors.border },
    alertBox: {
      marginHorizontal: 20, marginTop: 16, borderRadius: colors.radius, padding: 16, flexDirection: "row", gap: 12, alignItems: "flex-start",
    },
    alertIcon: { width: 36, height: 36, borderRadius: 18, justifyContent: "center", alignItems: "center" },
    alertTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", marginBottom: 3 },
    alertText: { fontSize: 13, fontFamily: "Inter_400Regular", lineHeight: 19 },
  });

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.title}>My Fines</Text>
      </View>

      {isLoading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <ScrollView
          refreshControl={<RefreshControl refreshing={isLoading} onRefresh={refetch} />}
          contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 34 + 84 : 84 + insets.bottom }}
        >
          <View style={s.totalCard}>
            <LinearGradient
              colors={hasFines ? [colors.warning, "#B45309"] : [colors.success, "#15803D"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <View style={s.totalInner}>
                <Text style={s.totalLabel}>Total Fine Amount</Text>
                <Text style={s.totalAmount}>RM {(fines?.totalFine ?? 0).toFixed(2)}</Text>
                <Text style={s.totalSub}>
                  {fines?.totalAbsences ?? 0} absence{(fines?.totalAbsences ?? 0) !== 1 ? "s" : ""} recorded
                </Text>
              </View>
            </LinearGradient>
          </View>

          <View style={s.breakdownCard}>
            <InfoRow label="Fine per Absence" value={`RM ${(fines?.finePerAbsence ?? 100).toFixed(2)}`} />
            <View style={s.divider} />
            <InfoRow label="Total Absences" value={String(fines?.totalAbsences ?? 0)} />
            <View style={s.divider} />
            <InfoRow label="Committee Role" value={fines?.isManagementRole ? "Yes (2× multiplier)" : "No"} />
            <View style={s.divider} />
            <InfoRow label="Total Fine" value={`RM ${(fines?.totalFine ?? 0).toFixed(2)}`} bold />
          </View>

          {hasFines ? (
            <View style={[s.alertBox, { backgroundColor: colors.warning + "14", borderWidth: 1, borderColor: colors.warning + "30" }]}>
              <View style={[s.alertIcon, { backgroundColor: colors.warning + "25" }]}>
                <Ionicons name="warning" size={20} color={colors.warning} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[s.alertTitle, { color: colors.warning }]}>Outstanding Fine</Text>
                <Text style={[s.alertText, { color: colors.mutedForeground }]}>
                  Please settle your outstanding fine with your TGM president.
                </Text>
              </View>
            </View>
          ) : (
            <View style={[s.alertBox, { backgroundColor: colors.success + "12", borderWidth: 1, borderColor: colors.success + "25" }]}>
              <View style={[s.alertIcon, { backgroundColor: colors.success + "20" }]}>
                <Ionicons name="checkmark-circle" size={20} color={colors.success} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[s.alertTitle, { color: colors.success }]}>All Clear!</Text>
                <Text style={[s.alertText, { color: colors.mutedForeground }]}>
                  No outstanding fines. Keep up your attendance!
                </Text>
              </View>
            </View>
          )}
        </ScrollView>
      )}
    </View>
  );
}
