import {
  useListProfessorNotifications,
  useSendNotification,
  getListProfessorNotificationsQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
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
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";

const NOTIF_TYPES = [
  { value: "general", label: "General", icon: "megaphone-outline", color: "#3B82F6" },
  { value: "venue_change", label: "Venue Change", icon: "location-outline", color: "#F97316" },
  { value: "time_update", label: "Time Update", icon: "time-outline", color: "#8B5CF6" },
  { value: "reminder", label: "Reminder", icon: "alarm-outline", color: "#F59E0B" },
] as const;

type NotifType = (typeof NOTIF_TYPES)[number]["value"];

function timeAgo(date: string) {
  const diff = Date.now() - new Date(date).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function ProfessorNotificationsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const qc = useQueryClient();

  const { data: notifications, isLoading, refetch } = useListProfessorNotifications({
    query: { queryKey: getListProfessorNotificationsQueryKey() },
  });
  const sendNotification = useSendNotification();

  const [showModal, setShowModal] = useState(false);
  const [notifTitle, setNotifTitle] = useState("");
  const [notifMessage, setNotifMessage] = useState("");
  const [notifType, setNotifType] = useState<NotifType>("general");
  const [sending, setSending] = useState(false);

  const sorted = [...(notifications ?? [])].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  const handleSend = async () => {
    if (!notifTitle.trim() || !notifMessage.trim()) {
      Alert.alert("Required", "Please enter a title and message.");
      return;
    }
    setSending(true);
    try {
      await sendNotification.mutateAsync({
        data: { title: notifTitle.trim(), message: notifMessage.trim(), type: notifType },
      });
      qc.invalidateQueries({ queryKey: getListProfessorNotificationsQueryKey() });
      setShowModal(false);
      setNotifTitle("");
      setNotifMessage("");
      setNotifType("general");
      Alert.alert("Sent!", "Notification delivered to all students in your TGM.");
    } catch (e: any) {
      Alert.alert("Error", e?.data?.error ?? "Failed to send.");
    } finally {
      setSending(false);
    }
  };

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      paddingTop: topPad + 16, paddingHorizontal: 20, paddingBottom: 18, backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.border, flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      shadowColor: colors.shadow, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 2,
    },
    title: { fontSize: 22, fontFamily: "Inter_700Bold", color: colors.foreground },
    sendBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primary, justifyContent: "center", alignItems: "center", shadowColor: colors.primary, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 6, elevation: 3 },
    card: {
      backgroundColor: colors.card, marginHorizontal: 16, marginTop: 10, borderRadius: colors.radius, padding: 16, flexDirection: "row", gap: 14,
      shadowColor: colors.shadow, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 1,
    },
    iconBox: { width: 42, height: 42, borderRadius: 12, justifyContent: "center", alignItems: "center" },
    notifTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    message: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 4, lineHeight: 19 },
    timeBadge: { marginTop: 8, alignSelf: "flex-start", backgroundColor: colors.muted, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
    timeText: { fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground },
    empty: { alignItems: "center", paddingTop: 80, gap: 10 },
    emptyIconCircle: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.muted, justifyContent: "center", alignItems: "center", marginBottom: 4 },
    emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", color: colors.mutedForeground },
    sheet: { backgroundColor: colors.card, borderTopLeftRadius: colors.radius, borderTopRightRadius: colors.radius, padding: 24, paddingBottom: insets.bottom + 24 },
    handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: "center", marginBottom: 20 },
    sheetTitle: { fontSize: 20, fontFamily: "Inter_700Bold", color: colors.foreground, marginBottom: 4 },
    sheetSub: { fontSize: 14, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginBottom: 20, lineHeight: 20 },
    label: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.foreground, marginBottom: 8 },
    typeChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1.5, marginRight: 8, marginBottom: 8, flexDirection: "row", alignItems: "center", gap: 6 },
    input: { backgroundColor: colors.muted, borderRadius: colors.radius, paddingHorizontal: 14, paddingVertical: 14, fontSize: 14, fontFamily: "Inter_400Regular", color: colors.foreground, borderWidth: 1, borderColor: colors.border, marginBottom: 14 },
    textArea: { backgroundColor: colors.muted, borderRadius: colors.radius, paddingHorizontal: 14, paddingVertical: 14, fontSize: 14, fontFamily: "Inter_400Regular", color: colors.foreground, borderWidth: 1, borderColor: colors.border, height: 100, textAlignVertical: "top", marginBottom: 16 },
    actionBtn: { backgroundColor: colors.primary, borderRadius: colors.radius, height: 54, justifyContent: "center", alignItems: "center", shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 8, elevation: 4 },
    cancelBtn: { height: 44, justifyContent: "center", alignItems: "center", marginTop: 6 },
  });

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.title}>Notifications</Text>
        <TouchableOpacity style={s.sendBtn} onPress={() => setShowModal(true)} testID="btn-send-notif">
          <Ionicons name="send" size={18} color="#fff" />
        </TouchableOpacity>
      </View>

      {isLoading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={sorted}
          keyExtractor={(item) => String(item.id)}
          refreshControl={<RefreshControl refreshing={isLoading} onRefresh={refetch} />}
          contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 34 + 84 : 84 + insets.bottom, paddingTop: 4 }}
          ListEmptyComponent={
            <View style={s.empty}>
              <View style={s.emptyIconCircle}>
                <Ionicons name="notifications-off-outline" size={32} color={colors.mutedForeground} />
              </View>
              <Text style={s.emptyText}>No notifications sent yet</Text>
            </View>
          }
          renderItem={({ item }) => {
            const typeConfig = NOTIF_TYPES.find(t => t.value === item.type) ?? NOTIF_TYPES[0];
            return (
              <View style={s.card}>
                <View style={[s.iconBox, { backgroundColor: typeConfig.color + "18" }]}>
                  <Ionicons name={typeConfig.icon as any} size={20} color={typeConfig.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.notifTitle}>{item.title}</Text>
                  <Text style={s.message}>{item.message}</Text>
                  <View style={s.timeBadge}>
                    <Text style={s.timeText}>{timeAgo(item.createdAt as any)}</Text>
                  </View>
                </View>
              </View>
            );
          }}
        />
      )}

      <Modal visible={showModal} transparent animationType="slide" onRequestClose={() => setShowModal(false)}>
        <KeyboardAvoidingView style={{ flex: 1, justifyContent: "flex-end" }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" }}>
            <View style={s.sheet}>
              <View style={s.handle} />
              <Text style={s.sheetTitle}>Send Notification</Text>
              <Text style={s.sheetSub}>Broadcast a message to all students in your TGM.</Text>

              <Text style={s.label}>Type</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 12 }}>
                {NOTIF_TYPES.map((t) => (
                  <TouchableOpacity
                    key={t.value}
                    style={[s.typeChip, { backgroundColor: notifType === t.value ? t.color : "transparent", borderColor: notifType === t.value ? t.color : colors.border }]}
                    onPress={() => setNotifType(t.value)}
                  >
                    <Ionicons name={t.icon as any} size={14} color={notifType === t.value ? "#fff" : t.color} />
                    <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: notifType === t.value ? "#fff" : colors.mutedForeground }}>{t.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Text style={s.label}>Title</Text>
              <TextInput
                style={s.input}
                value={notifTitle}
                onChangeText={setNotifTitle}
                placeholder="e.g. Venue Changed to Room 203"
                placeholderTextColor={colors.mutedForeground}
              />
              <Text style={s.label}>Message</Text>
              <TextInput
                style={s.textArea}
                value={notifMessage}
                onChangeText={setNotifMessage}
                placeholder="Enter your message..."
                placeholderTextColor={colors.mutedForeground}
                multiline
              />

              <TouchableOpacity
                style={[s.actionBtn, sending && { opacity: 0.65 }]}
                onPress={handleSend}
                disabled={sending}
              >
                {sending ? <ActivityIndicator color="#fff" /> : <Text style={{ color: "#fff", fontSize: 16, fontFamily: "Inter_700Bold" }}>Send to All Students</Text>}
              </TouchableOpacity>
              <TouchableOpacity style={s.cancelBtn} onPress={() => setShowModal(false)}>
                <Text style={{ color: colors.mutedForeground, fontSize: 15, fontFamily: "Inter_400Regular" }}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
