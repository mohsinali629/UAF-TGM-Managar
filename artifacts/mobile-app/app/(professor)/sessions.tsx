import { useListSessions, useCreateSession, getListSessionsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";

export default function SessionsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const qc = useQueryClient();
  const topPad = Platform.OS === "web" ? 67 : insets.top;

  const { data: sessions, isLoading, refetch } = useListSessions(undefined, { query: { queryKey: getListSessionsQueryKey() } });
  const createSession = useCreateSession();
  const [showModal, setShowModal] = useState(false);
  const [creating, setCreating] = useState(false);

  const sorted = sessions?.slice().sort((a, b) => new Date(b.sessionDate).getTime() - new Date(a.sessionDate).getTime()) ?? [];

  const handleCreate = async () => {
    setCreating(true);
    try {
      const res = await createSession.mutateAsync({ data: { sessionDate: new Date().toISOString() } });
      qc.invalidateQueries({ queryKey: getListSessionsQueryKey() });
      setShowModal(false);
      router.push(`/(professor)/session/${res.id}`);
    } catch (e: any) {
      Alert.alert("Error", e?.data?.error ?? "Could not create session.");
    } finally {
      setCreating(false);
    }
  };

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      paddingTop: topPad + 16,
      paddingHorizontal: 20,
      paddingBottom: 18,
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
    addBtn: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.primary,
      justifyContent: "center",
      alignItems: "center",
      shadowColor: colors.primary,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.3,
      shadowRadius: 6,
      elevation: 3,
    },
    card: {
      backgroundColor: colors.card,
      borderRadius: colors.radius,
      marginHorizontal: 16,
      marginTop: 10,
      padding: 16,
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
    dateBlock: {
      width: 46,
      height: 46,
      borderRadius: 12,
      backgroundColor: colors.primary + "12",
      justifyContent: "center",
      alignItems: "center",
    },
    dateDay: { fontSize: 18, fontFamily: "Inter_700Bold", color: colors.primary, lineHeight: 20 },
    dateMonth: { fontSize: 10, fontFamily: "Inter_600SemiBold", color: colors.primary, textTransform: "uppercase" },
    dateText: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    subText: { fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 2 },
    badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20 },
    empty: { alignItems: "center", paddingTop: 80, gap: 10 },
    emptyIconCircle: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.muted, justifyContent: "center", alignItems: "center", marginBottom: 4 },
    emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", color: colors.mutedForeground },
    sheet: { backgroundColor: colors.card, borderTopLeftRadius: colors.radius, borderTopRightRadius: colors.radius, padding: 28, paddingBottom: insets.bottom + 28 },
    handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: "center", marginBottom: 20 },
    sheetTitle: { fontSize: 20, fontFamily: "Inter_700Bold", color: colors.foreground, marginBottom: 6 },
    sheetSub: { fontSize: 14, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginBottom: 24, lineHeight: 20 },
    dateDisplay: { backgroundColor: colors.primary + "10", borderRadius: colors.radius, padding: 16, marginBottom: 24, alignItems: "center", borderWidth: 1, borderColor: colors.primary + "25" },
    dateDisplayText: { fontSize: 16, fontFamily: "Inter_600SemiBold", color: colors.primary },
    confirmBtn: { backgroundColor: colors.primary, borderRadius: colors.radius, height: 54, justifyContent: "center", alignItems: "center", shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 8, elevation: 4 },
    confirmBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_700Bold" },
    cancelBtn: { height: 48, justifyContent: "center", alignItems: "center", marginTop: 6 },
    cancelText: { color: colors.mutedForeground, fontSize: 15, fontFamily: "Inter_400Regular" },
  });

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.title}>Sessions</Text>
        <TouchableOpacity style={s.addBtn} onPress={() => setShowModal(true)} testID="btn-new-session">
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : sorted.length === 0 ? (
        <View style={s.empty}>
          <View style={s.emptyIconCircle}>
            <Ionicons name="calendar-outline" size={32} color={colors.mutedForeground} />
          </View>
          <Text style={s.emptyText}>No sessions yet</Text>
        </View>
      ) : (
        <FlatList
          data={sorted}
          keyExtractor={(i) => String(i.id)}
          contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 34 + 84 : 84 + insets.bottom, paddingTop: 8 }}
          refreshControl={<RefreshControl refreshing={isLoading} onRefresh={refetch} />}
          renderItem={({ item }) => {
            const d = new Date(item.sessionDate);
            const isSubmitted = item.status === "submitted";
            return (
              <TouchableOpacity style={s.card} onPress={() => router.push(`/(professor)/session/${item.id}`)} testID={`card-session-${item.id}`}>
                <View style={{ width: 4, position: "absolute", left: 0, top: 0, bottom: 0, borderTopLeftRadius: colors.radius, borderBottomLeftRadius: colors.radius, backgroundColor: isSubmitted ? colors.success : colors.warning }} />
                <View style={[s.dateBlock, { marginLeft: 8 }]}>
                  <Text style={s.dateDay}>{d.getDate()}</Text>
                  <Text style={s.dateMonth}>{d.toLocaleString("en-GB", { month: "short" })}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.dateText}>{d.toLocaleDateString("en-GB", { weekday: "long", year: "numeric" })}</Text>
                  <Text style={s.subText}>{(item.presentCount ?? 0)} present · {(item.absentCount ?? 0)} absent · {(item.leaveCount ?? 0)} leave</Text>
                </View>
                <View style={[s.badge, { backgroundColor: isSubmitted ? colors.success + "18" : colors.warning + "18" }]}>
                  <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: isSubmitted ? colors.success : colors.warning }}>{isSubmitted ? "Submitted" : "Open"}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={colors.mutedForeground} />
              </TouchableOpacity>
            );
          }}
          scrollEnabled
        />
      )}

      <Modal visible={showModal} transparent animationType="slide" onRequestClose={() => setShowModal(false)}>
        <KeyboardAvoidingView style={{ flex: 1, justifyContent: "flex-end" }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" }}>
            <View style={s.sheet}>
              <View style={s.handle} />
              <Text style={s.sheetTitle}>New Attendance Session</Text>
              <Text style={s.sheetSub}>Create a session for today's TGM meeting to start marking attendance.</Text>
              <View style={s.dateDisplay}>
                <Text style={s.dateDisplayText}>{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</Text>
              </View>
              <TouchableOpacity style={[s.confirmBtn, creating && { opacity: 0.65 }]} onPress={handleCreate} disabled={creating} testID="btn-confirm-create-session">
                {creating ? <ActivityIndicator color="#fff" /> : <Text style={s.confirmBtnText}>Create & Open Session</Text>}
              </TouchableOpacity>
              <TouchableOpacity style={s.cancelBtn} onPress={() => setShowModal(false)}>
                <Text style={s.cancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
