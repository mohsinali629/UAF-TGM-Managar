import {
  useGetFineSettings,
  useUpdateFineSettings,
  getGetFineSettingsQueryKey,
  useListTasks,
  useCreateTask,
  getListTasksQueryKey,
  useListStudents,
} from "@workspace/api-client-react";
import { LinearGradient } from "expo-linear-gradient";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import { ChangePasswordModal } from "@/components/ChangePasswordModal";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "@/context/AuthContext";
import { useColors } from "@/hooks/useColors";

export default function ProfessorProfileScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const { user, signOut } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();

  const { data: fineSettings } = useGetFineSettings({
    query: { queryKey: getGetFineSettingsQueryKey() },
  });
  const updateFineSettings = useUpdateFineSettings();
  const [finePerAbsence, setFinePerAbsence] = useState("");
  const [savingFines, setSavingFines] = useState(false);

  const { data: tasks, isLoading: tasksLoading, refetch: refetchTasks } = useListTasks({
    query: { queryKey: getListTasksQueryKey() },
  });
  const { data: students } = useListStudents();
  const createTask = useCreateTask();

  const [showTaskModal, setShowTaskModal] = useState(false);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDesc, setTaskDesc] = useState("");
  const [taskDue, setTaskDue] = useState("");
  const [creatingTask, setCreatingTask] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);

  const handleSaveFines = async () => {
    const fa = parseFloat(finePerAbsence || String(fineSettings?.finePerAbsence ?? 100));
    if (isNaN(fa) || fa < 0) {
      Alert.alert("Invalid", "Please enter a valid fine amount.");
      return;
    }
    setSavingFines(true);
    try {
      await updateFineSettings.mutateAsync({ data: { finePerAbsence: fa } });
      qc.invalidateQueries({ queryKey: getGetFineSettingsQueryKey() });
      setFinePerAbsence("");
      Alert.alert("Saved", "Fine settings updated.");
    } catch (e: any) {
      Alert.alert("Error", e?.data?.error ?? "Failed to save.");
    } finally {
      setSavingFines(false);
    }
  };

  const handleCreateTask = async () => {
    if (!taskTitle.trim()) {
      Alert.alert("Required", "Please enter a task title.");
      return;
    }
    setCreatingTask(true);
    try {
      const assignedTo = (students ?? []).map((s) => s.id);
      await createTask.mutateAsync({
        data: {
          title: taskTitle.trim(),
          description: taskDesc.trim(),
          assignedTo,
          dueDate: taskDue.trim() || null,
        },
      });
      qc.invalidateQueries({ queryKey: getListTasksQueryKey() });
      setShowTaskModal(false);
      setTaskTitle("");
      setTaskDesc("");
      setTaskDue("");
      Alert.alert("Created", "Task assigned to all students in your TGM.");
    } catch (e: any) {
      Alert.alert("Error", e?.data?.error ?? "Failed to create task.");
    } finally {
      setCreatingTask(false);
    }
  };

  const handleSignOut = () => {
    Alert.alert("Sign Out", "Are you sure?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign Out",
        style: "destructive",
        onPress: async () => {
          await signOut();
          router.replace("/login");
        },
      },
    ]);
  };

  const sortedTasks = (tasks ?? [])
    .slice()
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    avatarCircle: {
      width: 84,
      height: 84,
      borderRadius: 42,
      backgroundColor: "rgba(255,255,255,0.22)",
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 3,
      borderColor: "rgba(255,255,255,0.4)",
      marginBottom: 14,
    },
    avatarText: { fontSize: 34, fontFamily: "Inter_700Bold", color: "#fff" },
    heroName: { fontSize: 22, fontFamily: "Inter_700Bold", color: "#fff" },
    heroRole: { fontSize: 14, fontFamily: "Inter_400Regular", color: "rgba(255,255,255,0.75)", marginTop: 5 },
    section: { marginTop: 24, paddingHorizontal: 20 },
    sectionHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
    sectionTitle: { fontSize: 13, fontFamily: "Inter_700Bold", color: colors.mutedForeground, textTransform: "uppercase", letterSpacing: 0.8 },
    addBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.primary, justifyContent: "center", alignItems: "center", shadowColor: colors.primary, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 5, elevation: 3 },
    fineCard: {
      backgroundColor: colors.card,
      borderRadius: colors.radius,
      padding: 18,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
      elevation: 2,
      gap: 14,
    },
    infoRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    infoLabel: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground },
    infoValue: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    divider: { height: 1, backgroundColor: colors.border },
    label: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.foreground, marginBottom: 6 },
    inputRow: { flexDirection: "row", alignItems: "center", backgroundColor: colors.muted, borderRadius: 10, paddingHorizontal: 14, borderWidth: 1, borderColor: colors.border, marginBottom: 4 },
    input: { flex: 1, height: 44, fontSize: 15, fontFamily: "Inter_400Regular", color: colors.foreground },
    hint: { fontSize: 11, fontFamily: "Inter_400Regular", color: colors.mutedForeground },
    saveBtn: { backgroundColor: colors.primary, borderRadius: colors.radius, height: 48, justifyContent: "center", alignItems: "center", marginTop: 4, shadowColor: colors.primary, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.2, shadowRadius: 6, elevation: 3 },
    saveBtnText: { color: "#fff", fontSize: 14, fontFamily: "Inter_600SemiBold" },
    taskCard: {
      backgroundColor: colors.card,
      borderRadius: colors.radius,
      padding: 14,
      marginBottom: 10,
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 12,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
      elevation: 1,
    },
    taskTitle: { fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.foreground, flex: 1 },
    taskDue: { fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 3 },
    taskBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, alignSelf: "flex-start" },
    taskBadgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold" },
    emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", color: colors.mutedForeground, textAlign: "center", paddingVertical: 16 },
    signOutBtn: {
      backgroundColor: colors.destructive + "12",
      borderRadius: colors.radius,
      height: 54,
      justifyContent: "center",
      alignItems: "center",
      marginHorizontal: 20,
      marginTop: 24,
      marginBottom: 10,
      borderWidth: 1.5,
      borderColor: colors.destructive + "40",
      flexDirection: "row",
      gap: 10,
    },
    signOutText: { color: colors.destructive, fontSize: 15, fontFamily: "Inter_600SemiBold" },
    sheet: { backgroundColor: colors.card, borderTopLeftRadius: colors.radius, borderTopRightRadius: colors.radius, padding: 24, paddingBottom: insets.bottom + 24 },
    handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: "center", marginBottom: 20 },
    sheetTitle: { fontSize: 20, fontFamily: "Inter_700Bold", color: colors.foreground, marginBottom: 4 },
    sheetSub: { fontSize: 14, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginBottom: 20, lineHeight: 20 },
    sheetInput: { backgroundColor: colors.muted, borderRadius: colors.radius, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14, fontFamily: "Inter_400Regular", color: colors.foreground, borderWidth: 1, borderColor: colors.border, marginBottom: 12 },
    createBtn: { backgroundColor: colors.primary, borderRadius: colors.radius, height: 54, justifyContent: "center", alignItems: "center", marginTop: 4, shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 8, elevation: 4 },
    cancelBtn: { height: 44, justifyContent: "center", alignItems: "center", marginTop: 4 },
  });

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
            <Text style={s.avatarText}>{(user?.name ?? "P").charAt(0).toUpperCase()}</Text>
          </View>
          <Text style={s.heroName}>{user?.name}</Text>
          <Text style={s.heroRole}>
            {user?.role === "admin" ? "Administrator" : "Professor"}{user?.tgmId ? ` · TGM #${user.tgmId}` : ""}
          </Text>
        </LinearGradient>

        <View style={s.section}>
          <Text style={[s.sectionTitle, { marginBottom: 14 }]}>Fine Settings</Text>
          <View style={s.fineCard}>
            <View style={s.infoRow}>
              <Text style={s.infoLabel}>Management Multiplier</Text>
              <Text style={s.infoValue}>{fineSettings?.managementMultiplier ?? 2}× (committee roles)</Text>
            </View>
            <View style={s.divider} />
            <View>
              <Text style={s.label}>Fine Per Absence (RM)</Text>
              <View style={s.inputRow}>
                <TextInput
                  style={s.input}
                  value={finePerAbsence}
                  onChangeText={setFinePerAbsence}
                  placeholder={String(fineSettings?.finePerAbsence ?? 100)}
                  placeholderTextColor={colors.mutedForeground}
                  keyboardType="decimal-pad"
                  testID="input-fine-per-absence"
                />
              </View>
              <Text style={s.hint}>Current: RM {fineSettings?.finePerAbsence ?? 100} per absence</Text>
            </View>
            <TouchableOpacity style={[s.saveBtn, savingFines && { opacity: 0.65 }]} onPress={handleSaveFines} disabled={savingFines} testID="btn-save-fines">
              {savingFines ? <ActivityIndicator color="#fff" /> : <Text style={s.saveBtnText}>Save Fine Settings</Text>}
            </TouchableOpacity>
          </View>
        </View>

        <View style={s.section}>
          <View style={s.sectionHeader}>
            <Text style={s.sectionTitle}>Tasks</Text>
            <TouchableOpacity style={s.addBtn} onPress={() => setShowTaskModal(true)} testID="btn-new-task">
              <Ionicons name="add" size={18} color="#fff" />
            </TouchableOpacity>
          </View>

          {tasksLoading ? (
            <ActivityIndicator color={colors.primary} />
          ) : sortedTasks.length === 0 ? (
            <Text style={s.emptyText}>No tasks assigned yet</Text>
          ) : (
            sortedTasks.map((task) => {
              const isDone = task.status === "completed";
              return (
                <View key={task.id} style={[s.taskCard, isDone && { opacity: 0.55 }]} testID={`card-task-${task.id}`}>
                  <View style={{ flex: 1 }}>
                    <Text style={[s.taskTitle, isDone && { textDecorationLine: "line-through" }]}>{task.title}</Text>
                    {task.dueDate && (
                      <Text style={s.taskDue}>
                        Due: {new Date(task.dueDate).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                      </Text>
                    )}
                    <Text style={[s.taskDue, { marginTop: 4 }]}>
                      {task.assignedTo?.length ?? 0} student{(task.assignedTo?.length ?? 0) !== 1 ? "s" : ""} assigned
                    </Text>
                  </View>
                  <View style={[s.taskBadge, { backgroundColor: isDone ? colors.success + "20" : colors.warning + "20" }]}>
                    <Text style={[s.taskBadgeText, { color: isDone ? colors.success : colors.warning }]}>{isDone ? "Done" : "Pending"}</Text>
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

        <TouchableOpacity style={s.signOutBtn} onPress={handleSignOut} testID="btn-sign-out">
          <Ionicons name="log-out-outline" size={20} color={colors.destructive} />
          <Text style={s.signOutText}>Sign Out</Text>
        </TouchableOpacity>
      </ScrollView>

      <ChangePasswordModal visible={showPasswordModal} onClose={() => setShowPasswordModal(false)} />

      <Modal visible={showTaskModal} transparent animationType="slide" onRequestClose={() => setShowTaskModal(false)}>
        <KeyboardAvoidingView style={{ flex: 1, justifyContent: "flex-end" }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
          <View style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" }}>
            <View style={s.sheet}>
              <View style={s.handle} />
              <Text style={s.sheetTitle}>New Task</Text>
              <Text style={s.sheetSub}>Assign a task to all students in your TGM.</Text>

              <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.foreground, marginBottom: 6 }}>Title *</Text>
              <TextInput style={s.sheetInput} value={taskTitle} onChangeText={setTaskTitle} placeholder="e.g. Submit event proposal" placeholderTextColor={colors.mutedForeground} testID="input-task-title" />

              <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.foreground, marginBottom: 6 }}>Description</Text>
              <TextInput style={[s.sheetInput, { height: 80, textAlignVertical: "top" }]} value={taskDesc} onChangeText={setTaskDesc} placeholder="Optional details..." placeholderTextColor={colors.mutedForeground} multiline testID="input-task-desc" />

              <Text style={{ fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.foreground, marginBottom: 6 }}>Due Date (optional)</Text>
              <TextInput style={s.sheetInput} value={taskDue} onChangeText={setTaskDue} placeholder="YYYY-MM-DD" placeholderTextColor={colors.mutedForeground} testID="input-task-due" />

              <TouchableOpacity style={[s.createBtn, creatingTask && { opacity: 0.65 }]} onPress={handleCreateTask} disabled={creatingTask} testID="btn-create-task">
                {creatingTask ? <ActivityIndicator color="#fff" /> : <Text style={{ color: "#fff", fontSize: 16, fontFamily: "Inter_700Bold" }}>Assign Task</Text>}
              </TouchableOpacity>
              <TouchableOpacity style={s.cancelBtn} onPress={() => setShowTaskModal(false)}>
                <Text style={{ color: colors.mutedForeground, fontSize: 15, fontFamily: "Inter_400Regular" }}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}
