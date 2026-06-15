import { useListStudents, getListStudentsQueryKey } from "@workspace/api-client-react";
import React, { useState } from "react";
import { ActivityIndicator, FlatList, Platform, RefreshControl, StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useColors } from "@/hooks/useColors";

const AVATAR_COLORS = ["#3B82F6", "#10B981", "#8B5CF6", "#F59E0B", "#EF4444", "#06B6D4", "#84CC16", "#F97316", "#EC4899", "#14B8A6"];

function getAvatarColor(name: string) {
  return AVATAR_COLORS[name.charCodeAt(0) % AVATAR_COLORS.length];
}

export default function StudentsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === "web" ? 67 : insets.top;
  const [search, setSearch] = useState("");

  const { data: students, isLoading, refetch } = useListStudents({ query: { queryKey: getListStudentsQueryKey() } });

  const filtered = (students ?? []).filter((s) =>
    s.name.toLowerCase().includes(search.toLowerCase()) ||
    s.agNumber.toLowerCase().includes(search.toLowerCase())
  );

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
    titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 14 },
    title: { fontSize: 22, fontFamily: "Inter_700Bold", color: colors.foreground },
    countBadge: { backgroundColor: colors.primary + "14", borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4 },
    countBadgeText: { fontSize: 13, fontFamily: "Inter_600SemiBold", color: colors.primary },
    searchRow: { flexDirection: "row", alignItems: "center", backgroundColor: colors.muted, borderRadius: 12, paddingHorizontal: 14, gap: 10, borderWidth: 1, borderColor: colors.border },
    searchInput: { flex: 1, height: 44, fontSize: 15, fontFamily: "Inter_400Regular", color: colors.foreground },
    card: {
      backgroundColor: colors.card,
      marginHorizontal: 16,
      marginTop: 10,
      borderRadius: colors.radius,
      padding: 14,
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
      shadowColor: colors.shadow,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
      elevation: 1,
    },
    avatar: { width: 44, height: 44, borderRadius: 22, justifyContent: "center", alignItems: "center" },
    avatarText: { fontSize: 16, fontFamily: "Inter_700Bold", color: "#fff" },
    name: { fontSize: 15, fontFamily: "Inter_600SemiBold", color: colors.foreground },
    sub: { fontSize: 12, fontFamily: "Inter_400Regular", color: colors.mutedForeground, marginTop: 2 },
    roleBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 20, backgroundColor: colors.primary + "14" },
    roleBadgeText: { fontSize: 11, fontFamily: "Inter_600SemiBold", color: colors.primary },
    emptyBox: { alignItems: "center", paddingTop: 80, gap: 10 },
    emptyIconCircle: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.muted, justifyContent: "center", alignItems: "center", marginBottom: 4 },
    emptyText: { fontSize: 14, color: colors.mutedForeground, fontFamily: "Inter_400Regular" },
    resultText: { fontSize: 13, fontFamily: "Inter_400Regular", color: colors.mutedForeground, paddingHorizontal: 20, paddingTop: 14, paddingBottom: 2 },
  });

  return (
    <View style={s.container}>
      <View style={s.header}>
        <View style={s.titleRow}>
          <Text style={s.title}>Students</Text>
          {!isLoading && (
            <View style={s.countBadge}>
              <Text style={s.countBadgeText}>{students?.length ?? 0} total</Text>
            </View>
          )}
        </View>
        <View style={s.searchRow}>
          <Ionicons name="search" size={18} color={colors.mutedForeground} />
          <TextInput
            style={s.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search by name or AG number..."
            placeholderTextColor={colors.mutedForeground}
            testID="input-search-students"
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch("")}>
              <Ionicons name="close-circle" size={18} color={colors.mutedForeground} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {isLoading ? (
        <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => String(item.id)}
          scrollEnabled
          ListHeaderComponent={
            search ? (
              <Text style={s.resultText}>{filtered.length} result{filtered.length !== 1 ? "s" : ""} for "{search}"</Text>
            ) : null
          }
          contentContainerStyle={{ paddingBottom: Platform.OS === "web" ? 34 + 84 : 84 + insets.bottom, paddingTop: 4 }}
          refreshControl={<RefreshControl refreshing={isLoading} onRefresh={refetch} />}
          ListEmptyComponent={
            <View style={s.emptyBox}>
              <View style={s.emptyIconCircle}>
                <Ionicons name="people-outline" size={32} color={colors.mutedForeground} />
              </View>
              <Text style={s.emptyText}>{search ? "No students match your search" : "No students in your TGM"}</Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={s.card} testID={`card-student-${item.id}`}>
              <View style={[s.avatar, { backgroundColor: getAvatarColor(item.name) }]}>
                <Text style={s.avatarText}>{item.name.charAt(0).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.name}>{item.name}</Text>
                <Text style={s.sub}>{item.agNumber} · Semester {item.semester}</Text>
              </View>
              {item.role && (
                <View style={s.roleBadge}>
                  <Text style={s.roleBadgeText}>{(item.role as string).replace("_", " ")}</Text>
                </View>
              )}
            </View>
          )}
        />
      )}
    </View>
  );
}
