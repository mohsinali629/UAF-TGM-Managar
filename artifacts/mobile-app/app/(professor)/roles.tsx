import {
  useListRoles,
  useAssignRole,
  useRemoveRole,
  useListStudents,
  getListRolesQueryKey,
  getListStudentsQueryKey,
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
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";

const ROLES = [
  { value: "president", label: "President" },
  { value: "vice_president", label: "Vice President" },
  { value: "general_secretary", label: "General Secretary" },
  { value: "finance_secretary", label: "Finance Secretary" },
  { value: "information_secretary", label: "Information Secretary" },
] as const;

type RoleName = (typeof ROLES)[number]["value"];

const ROLE_CONFIG: Record<string, { icon: string; color: string }> = {
  president: { icon: "star", color: "#F59E0B" },
  vice_president: { icon: "star-half", color: "#8B5CF6" },
  general_secretary: { icon: "document-text", color: "#3B82F6" },
  finance_secretary: { icon: "cash", color: "#10B981" },
  information_secretary: { icon: "information-circle", color: "#06B6D4" },
};

const AVATAR_COLORS = ["#3B82F6", "#10B981", "#8B5CF6", "#F59E0B", "#EF4444", "#06B6D4", "#84CC16", "#F97316", "#EC4899", "#14B8A6"];
function getAvatarColor(name: string) {
  return AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length];
}

export default function RolesScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const qc = useQueryClient();

  const { data: roles, isLoading: rolesLoading, refetch } = useListRoles({ query: { queryKey: getListRolesQueryKey() } });
  const { data: students } = useListStudents({ query: { queryKey: getListStudentsQueryKey() } });
  const assignRole = useAssignRole();
  const removeRole = useRemoveRole();

  const [showModal, setShowModal] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<number | null>(null);
  const [selectedRole, setSelectedRole] = useState<RoleName>("president");

  const existingRoleNames = new Set((roles ?? []).map((r) => r.roleName));

  const handleAssign = async () => {
    if (!selectedStudent) { Alert.alert("Required", "Please select a student."); return; }
    try {
      await assignRole.mutateAsync({ data: { studentId: selectedStudent, roleName: selectedRole } });
      qc.invalidateQueries({ queryKey: getListRolesQueryKey() });
      setShowModal(false);
      setSelectedStudent(null);
      Alert.alert("Assigned", "Role has been assigned successfully.");
    } catch (e: any) {
      Alert.alert("Error", e?.data?.error ?? "Failed to assign role.");
    }
  };

  const handleRemove = (id: number, roleName: string) => {
    Alert.alert("Remove Role", `Remove ${roleName.replace(/_/g, " ")} assignment?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          try {
            await removeRole.mutateAsync({ id });
            qc.invalidateQueries({ queryKey: getListRolesQueryKey() });
          } catch (e: any) {
            Alert.alert("Error", e?.data?.error ?? "Failed to remove role.");
          }
        },
      },
    ]);
  };

  const s = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
      paddingTop: topPad + 16, paddingHorizontal: 20, paddingBottom: 18, backgroundColor: colors.card, borderBottomWidth: 1, borderBottomColor: colors.border, flexDirection: "row", alignItems: "center", justifyContent: "space-between",
      shadowColor: colors.shadow, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 2,
    },
    title: { fontSize: 22, fontFamily: "Inter_700Bold", color: colors.foreground },
    addBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primary, justifyContent: "center", alignItems: "center", shadowColor: colors.primary, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 6, elevation: 3 },
    card: {
      backgroundColor: colors.card, marginHorizontal: 16, marginTop: 10, borderRadius: colors.radius, padding: 16, flexDirection: "row", alignItems: "center", gap: 14,
      shadowColor: colors.shadow, shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 1,
    },
    iconBox: { width: 44, height: 44, borderRadius: 12, justifyContent: "center", alignItems: "center" },
    roleName: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    studentName: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 2 },
    removeBtn: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.destructive + "12", justifyContent: "center", alignItems: "center" },
    empty: { alignItems: "center", paddingTop: 80, gap: 10 },
    emptyIconCircle: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.muted, justifyContent: "center", alignItems: "center", marginBottom: 4 },
    emptyText: { fontSize: 14, fontFamily: "Inter_400Regular", color: colors.mutedForeground },
    sheet: { backgroundColor: colors.card, borderTopLeftRadius: colors.radius, borderTopRightRadius: colors.radius, padding: 24, paddingBottom: insets.bottom + 24, maxHeight: "88%" },
    handle: { width: 36, height: 4, borderRadius: 2, backgroundColor: colors.border, alignSelf: "center", marginBottom: 20 },
    sheetTitle: { fontSize: 20, fontFamily: "Inter_700Bold", color: colors.foreground, marginBottom: 4 },
    sheetSub: { fontSize: 14, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginBottom: 20, lineHeight: 20 },
    label: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.foreground, marginBottom: 10 },
    roleChip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5, marginRight: 8, marginBottom: 8 },
    chipText: { fontSize: 13, fontFamily: "Inter_600SemiBold" },
    studentRow: { flexDirection: "row", alignItems: "center", paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: colors.border, gap: 12 },
    studentAvatar: { width: 38, height: 38, borderRadius: 19, justifyContent: "center", alignItems: "center" },
    confirmBtn: { backgroundColor: colors.primary, borderRadius: colors.radius, height: 54, justifyContent: "center", alignItems: "center", marginTop: 20, shadowColor: colors.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.25, shadowRadius: 8, elevation: 4 },
    cancelBtn: { height: 44, justifyContent: "center", alignItems: "center", marginTop: 6 },
  });

  const availableStudents = (students ?? []).filter(
    (s) => !(roles ?? []).some((r) => r.studentId === s.id && r.roleName === selectedRole)
  );

  return (
    <View style={s.container}>
      <View style={s.header}>
        <Text style={s.title}>TGM Roles</Text>
        <TouchableOpacity style={s.addBtn} onPress={() => setShowModal(true)} testID="btn-add-role">
          <Ionicons name="add" size={22} color="#fff" />
        </TouchableOpacity>
      </View>

      {rolesLoading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={roles ?? []}
          keyExtractor={(item) => String(item.id)}
          refreshControl={<RefreshControl refreshing={rolesLoading} onRefresh={refetch} />}
          contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 34 + 84 : 84 + insets.bottom, paddingTop: 4 }}
          ListEmptyComponent={
            <View style={s.empty}>
              <View style={s.emptyIconCircle}>
                <Ionicons name="star-outline" size={32} color={colors.mutedForeground} />
              </View>
              <Text style={s.emptyText}>No roles assigned yet</Text>
            </View>
          }
          renderItem={({ item }) => {
            const cfg = ROLE_CONFIG[item.roleName] ?? { icon: "person", color: colors.primary };
            return (
              <View style={s.card}>
                <View style={[s.iconBox, { backgroundColor: cfg.color + "18" }]}>
                  <Ionicons name={cfg.icon as any} size={22} color={cfg.color} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.roleName}>{item.roleName.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase())}</Text>
                  <Text style={s.studentName}>{(item as any).studentName ?? "Unknown"}</Text>
                  {(item as any).agNumber && <Text style={[s.studentName, { fontSize: 11 }]}>{(item as any).agNumber}</Text>}
                </View>
                <TouchableOpacity style={s.removeBtn} onPress={() => handleRemove(item.id, item.roleName)} testID={`btn-remove-role-${item.id}`}>
                  <Ionicons name="trash-outline" size={18} color={colors.destructive} />
                </TouchableOpacity>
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
              <Text style={s.sheetTitle}>Assign Role</Text>
              <Text style={s.sheetSub}>Pick a role, then select the student to assign.</Text>

              <Text style={s.label}>Role</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", marginBottom: 16 }}>
                {ROLES.map((r) => {
                  const cfg = ROLE_CONFIG[r.value];
                  const isSelected = selectedRole === r.value;
                  return (
                    <TouchableOpacity
                      key={r.value}
                      style={[s.roleChip, { backgroundColor: isSelected ? (cfg?.color ?? colors.primary) : "transparent", borderColor: isSelected ? (cfg?.color ?? colors.primary) : colors.border }]}
                      onPress={() => { setSelectedRole(r.value); setSelectedStudent(null); }}
                    >
                      <Text style={[s.chipText, { color: isSelected ? "#fff" : colors.mutedForeground }]}>{r.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={s.label}>Student</Text>
              <FlatList
                data={availableStudents}
                keyExtractor={(item) => String(item.id)}
                style={{ maxHeight: 220 }}
                ListEmptyComponent={
                  <Text style={{ color: colors.mutedForeground, fontSize: 13, fontFamily: "Inter_400Regular", paddingVertical: 10 }}>
                    No available students (role already assigned)
                  </Text>
                }
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={[s.studentRow, selectedStudent === item.id && { backgroundColor: colors.primary + "10", borderRadius: 10, paddingHorizontal: 8 }]}
                    onPress={() => setSelectedStudent(item.id)}
                  >
                    <View style={[s.studentAvatar, { backgroundColor: getAvatarColor(item.name) }]}>
                      <Text style={{ fontSize: 15, fontFamily: "Inter_700Bold", color: "#fff" }}>{item.name.charAt(0).toUpperCase()}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontFamily: "Inter_600SemiBold", color: colors.foreground }}>{item.name}</Text>
                      <Text style={{ fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground }}>{item.agNumber}</Text>
                    </View>
                    {selectedStudent === item.id && (
                      <Ionicons name="checkmark-circle" size={22} color={colors.primary} />
                    )}
                  </TouchableOpacity>
                )}
              />

              <TouchableOpacity
                style={[s.confirmBtn, (!selectedStudent || assignRole.isPending) && { opacity: 0.6 }]}
                onPress={handleAssign}
                disabled={!selectedStudent || assignRole.isPending}
              >
                {assignRole.isPending ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={{ color: "#fff", fontSize: 16, fontFamily: "Inter_700Bold" }}>Assign Role</Text>
                )}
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
