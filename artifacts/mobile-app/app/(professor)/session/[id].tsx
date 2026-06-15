import { useGetSession, useListAttendanceRecords, useMarkAttendance, useSubmitSession, useListStudents, getListSessionsQueryKey, getListAttendanceRecordsQueryKey, getGetSessionQueryKey, useGetUploadSignature } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import * as Haptics from "expo-haptics";
import React, { useState } from "react";
import { ActivityIndicator, Alert, FlatList, Platform, Pressable, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";

type AttendanceStatus = "present" | "absent" | "leave";

const STATUS_COLORS: Record<AttendanceStatus, string> = {
  present: "#16A34A",
  absent: "#DC2626",
  leave: "#D97706",
};

const STATUS_LABELS: Record<AttendanceStatus, string> = {
  present: "Present",
  absent: "Absent",
  leave: "Leave",
};

const STATUS_ICONS: Record<AttendanceStatus, string> = {
  present: "checkmark-circle",
  absent: "close-circle",
  leave: "time",
};

const AVATAR_COLORS = ["#3B82F6", "#10B981", "#8B5CF6", "#F59E0B", "#EF4444", "#06B6D4", "#84CC16", "#F97316"];
function getAvatarColor(name: string) {
  return AVATAR_COLORS[(name || "A").charCodeAt(0) % AVATAR_COLORS.length];
}

export default function SessionDetailScreen() {
  const colors = useColors();
  const { id } = useLocalSearchParams<{ id: string }>();
  const sessionId = Number(id);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const qc = useQueryClient();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const [submitting, setSubmitting] = useState(false);
  const [markingId, setMarkingId] = useState<number | null>(null);

  const { data: session, isLoading: sessionLoading } = useGetSession(sessionId, { query: { queryKey: getGetSessionQueryKey(sessionId) } });
  const { data: records, isLoading: recordsLoading, refetch: refetchRecords } = useListAttendanceRecords(sessionId, { query: { queryKey: getListAttendanceRecordsQueryKey(sessionId) } });
  const { data: students, isLoading: studentsLoading } = useListStudents();
  const markAttendance = useMarkAttendance();
  const submitSession = useSubmitSession();
  const { data: uploadSig } = useGetUploadSignature();

  const recordMap = new Map((records ?? []).map((r) => [r.studentId, r]));

  const handleMark = async (studentId: number, status: AttendanceStatus) => {
    setMarkingId(studentId);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await markAttendance.mutateAsync({ sessionId, data: { studentId, status } });
      qc.invalidateQueries({ queryKey: getListAttendanceRecordsQueryKey(sessionId) });
      qc.invalidateQueries({ queryKey: getGetSessionQueryKey(sessionId) });
    } catch (e: any) {
      Alert.alert("Error", e?.data?.error ?? "Failed to mark attendance.");
    } finally {
      setMarkingId(null);
    }
  };

  const uploadPhotoToCloudinary = async (uri: string): Promise<string> => {
    if (!uploadSig) throw new Error("No upload signature");
    const formData = new FormData();
    formData.append("file", { uri, type: "image/jpeg", name: "session.jpg" } as any);
    formData.append("timestamp", String(uploadSig.timestamp));
    formData.append("signature", uploadSig.signature);
    formData.append("api_key", uploadSig.apiKey);
    formData.append("upload_preset", uploadSig.uploadPreset);
    const res = await fetch(`https://api.cloudinary.com/v1_1/${uploadSig.cloudName}/image/upload`, { method: "POST", body: formData });
    const json = await res.json();
    if (!json.secure_url) throw new Error("Upload failed");
    return json.secure_url;
  };

  const handleSubmit = async () => {
    if (session?.status === "submitted") {
      Alert.alert("Already Submitted", "This session has already been submitted.");
      return;
    }

    Alert.alert("Submit Session", "Take a photo and capture GPS location to submit.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Proceed",
        onPress: async () => {
          setSubmitting(true);
          try {
            let latitude: number | undefined;
            let longitude: number | undefined;
            if (Platform.OS !== "web") {
              const { status } = await Location.requestForegroundPermissionsAsync();
              if (status === "granted") {
                const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
                latitude = loc.coords.latitude;
                longitude = loc.coords.longitude;
              }
            } else if (navigator.geolocation) {
              await new Promise<void>((resolve) => {
                navigator.geolocation.getCurrentPosition((pos) => {
                  latitude = pos.coords.latitude;
                  longitude = pos.coords.longitude;
                  resolve();
                }, () => resolve(), { timeout: 8000 });
              });
            }

            let photoUrl: string | undefined;
            const pickerResult = await ImagePicker.launchCameraAsync({ quality: 0.7, allowsEditing: false });
            if (!pickerResult.canceled && pickerResult.assets[0]) {
              try {
                photoUrl = await uploadPhotoToCloudinary(pickerResult.assets[0].uri);
              } catch {
                Alert.alert("Warning", "Photo upload failed but session will still be submitted.");
              }
            }

            await submitSession.mutateAsync({ id: sessionId, data: { photoUrl: photoUrl ?? "", latitude: latitude ?? 0, longitude: longitude ?? 0 } });
            qc.invalidateQueries({ queryKey: getGetSessionQueryKey(sessionId) });
            qc.invalidateQueries({ queryKey: getListSessionsQueryKey() });
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            Alert.alert("Submitted!", "Session has been submitted successfully.");
          } catch (e: any) {
            Alert.alert("Error", e?.data?.error ?? "Submission failed.");
          } finally {
            setSubmitting(false);
          }
        },
      },
    ]);
  };

  const isLoading = sessionLoading || recordsLoading || studentsLoading;

  const presentCount = Array.from(recordMap.values()).filter(r => r.status === "present").length;
  const absentCount = Array.from(recordMap.values()).filter(r => r.status === "absent").length;
  const leaveCount = Array.from(recordMap.values()).filter(r => r.status === "leave").length;
  const totalStudents = (students ?? []).length;
  const markedCount = recordMap.size;
  const progressPct = totalStudents > 0 ? (markedCount / totalStudents) * 100 : 0;
  const isSubmitted = session?.status === "submitted";

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      paddingTop: topPad + 12,
      paddingHorizontal: 20,
      paddingBottom: 16,
      backgroundColor: colors.card,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 4,
      elevation: 2,
    },
    backBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.muted, justifyContent: "center", alignItems: "center" },
    title: { fontSize: 18, fontFamily: "Inter_700Bold", color: colors.foreground, flex: 1 },
    sub: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 2 },
    submittedBadge: { backgroundColor: colors.success + "18", borderRadius: 20, paddingHorizontal: 10, paddingVertical: 5, flexDirection: "row", alignItems: "center", gap: 5 },
    statsBar: {
      backgroundColor: colors.card,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      paddingHorizontal: 16,
      paddingVertical: 12,
    },
    statsRow: { flexDirection: "row", gap: 8, marginBottom: 10 },
    statChip: { flex: 1, borderRadius: 10, paddingVertical: 10, alignItems: "center" },
    statNum: { fontSize: 20, fontFamily: "Inter_700Bold" },
    statLabel: { fontSize: 11, fontFamily: "Inter_400Regular", marginTop: 2 },
    progressBar: { height: 4, backgroundColor: colors.border, borderRadius: 2, overflow: "hidden" },
    progressFill: { height: "100%", backgroundColor: colors.primary, borderRadius: 2 },
    progressLabel: { fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground, textAlign: "right", marginTop: 5 },
    studentCard: {
      backgroundColor: colors.card,
      marginHorizontal: 14,
      marginTop: 8,
      borderRadius: colors.radius,
      padding: 14,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.04,
      shadowRadius: 3,
      elevation: 1,
    },
    avatarBox: { width: 40, height: 40, borderRadius: 20, justifyContent: "center", alignItems: "center" },
    studentName: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    studentAg: { fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 1 },
    statusRow: { flexDirection: "row", gap: 5 },
    statusBtn: { width: 60, paddingVertical: 8, borderRadius: 10, borderWidth: 1.5, alignItems: "center" },
    statusBtnText: { fontSize: 11, fontFamily: "Inter_600SemiBold", marginTop: 3 },
    submitArea: {
      padding: 16,
      paddingBottom: insets.bottom + 16,
      backgroundColor: colors.background,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    submitBtn: {
      borderRadius: colors.radius,
      height: 54,
      justifyContent: "center",
      alignItems: "center",
      flexDirection: "row",
      gap: 10,
    },
    submitBtnText: { color: "#fff", fontSize: 16, fontFamily: "Inter_700Bold" },
  });

  if (isLoading) return (
    <View style={[s.container, { justifyContent: "center", alignItems: "center" }]}>
      <ActivityIndicator color={colors.primary} size="large" />
    </View>
  );

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Pressable style={s.backBtn} onPress={() => router.back()} testID="btn-back">
          <Ionicons name="arrow-back" size={20} color={colors.foreground} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={s.title}>
            {new Date(session?.sessionDate ?? Date.now()).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
          </Text>
          <Text style={s.sub}>{isSubmitted ? "Submitted · Read-only" : "In Progress · Tap to mark"}</Text>
        </View>
        {isSubmitted && (
          <View style={s.submittedBadge}>
            <Ionicons name="checkmark-circle" size={16} color={colors.success} />
            <Text style={{ fontSize: 12, fontFamily: "Inter_600SemiBold", color: colors.success }}>Done</Text>
          </View>
        )}
      </View>

      <View style={s.statsBar}>
        <View style={s.statsRow}>
          <View style={[s.statChip, { backgroundColor: colors.success + "14" }]}>
            <Text style={[s.statNum, { color: colors.success }]}>{presentCount}</Text>
            <Text style={[s.statLabel, { color: colors.success }]}>Present</Text>
          </View>
          <View style={[s.statChip, { backgroundColor: colors.destructive + "14" }]}>
            <Text style={[s.statNum, { color: colors.destructive }]}>{absentCount}</Text>
            <Text style={[s.statLabel, { color: colors.destructive }]}>Absent</Text>
          </View>
          <View style={[s.statChip, { backgroundColor: colors.warning + "14" }]}>
            <Text style={[s.statNum, { color: colors.warning }]}>{leaveCount}</Text>
            <Text style={[s.statLabel, { color: colors.warning }]}>Leave</Text>
          </View>
          <View style={[s.statChip, { backgroundColor: colors.muted }]}>
            <Text style={[s.statNum, { color: colors.foreground }]}>{totalStudents}</Text>
            <Text style={[s.statLabel, { color: colors.mutedForeground }]}>Total</Text>
          </View>
        </View>
        <View style={s.progressBar}>
          <View style={[s.progressFill, { width: `${progressPct}%` as any }]} />
        </View>
        <Text style={s.progressLabel}>{markedCount}/{totalStudents} marked</Text>
      </View>

      <FlatList
        data={students ?? []}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={{ paddingBottom: 100, paddingTop: 6 }}
        scrollEnabled
        renderItem={({ item }) => {
          const record = recordMap.get(item.id);
          const currentStatus = record?.status as AttendanceStatus | undefined;
          const isMarking = markingId === item.id;
          return (
            <View style={s.studentCard} testID={`card-student-${item.id}`}>
              <View style={[s.avatarBox, { backgroundColor: getAvatarColor(item.name) }]}>
                <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: "#fff" }}>
                  {item.name.charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.studentName}>{item.name}</Text>
                <Text style={s.studentAg}>{item.agNumber}</Text>
              </View>
              {isMarking ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <View style={s.statusRow}>
                  {(["present", "absent", "leave"] as AttendanceStatus[]).map((status) => {
                    const isActive = currentStatus === status;
                    const col = STATUS_COLORS[status];
                    return (
                      <TouchableOpacity
                        key={status}
                        style={[
                          s.statusBtn,
                          {
                            backgroundColor: isActive ? col : col + "08",
                            borderColor: isActive ? col : colors.border,
                          },
                        ]}
                        onPress={() => !isSubmitted && handleMark(item.id, status)}
                        disabled={isSubmitted}
                        testID={`btn-mark-${status}-${item.id}`}
                      >
                        <Ionicons
                          name={STATUS_ICONS[status] as any}
                          size={16}
                          color={isActive ? "#fff" : col}
                        />
                        <Text style={[s.statusBtnText, { color: isActive ? "#fff" : col }]}>
                          {status === "present" ? "P" : status === "absent" ? "A" : "L"}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>
          );
        }}
      />

      {!isSubmitted && (
        <View style={s.submitArea}>
          <TouchableOpacity
            style={[s.submitBtn, { backgroundColor: submitting ? colors.mutedForeground : colors.primary }, submitting && { opacity: 0.7 }]}
            onPress={handleSubmit}
            disabled={submitting}
            testID="btn-submit-session"
          >
            {submitting ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Ionicons name="cloud-upload-outline" size={20} color="#fff" />
                <Text style={s.submitBtnText}>Submit Session</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}
