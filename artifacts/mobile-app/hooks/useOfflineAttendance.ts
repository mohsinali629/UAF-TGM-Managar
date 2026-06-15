import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { committeeApi } from "@/utils/committeeApi";

const QUEUE_KEY = "tgm_offline_attendance_queue";

export interface OfflineRecord {
  id: string;
  type: "mark";
  sessionId: number;
  studentId: number;
  status: "present" | "absent" | "leave";
  timestamp: number;
}

async function readQueue(): Promise<OfflineRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

async function writeQueue(queue: OfflineRecord[]) {
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
}

async function isOnline(): Promise<boolean> {
  try {
    const res = await fetch("https://www.google.com/generate_204", {
      method: "HEAD",
      cache: "no-store",
    });
    return res.status === 204 || res.ok;
  } catch {
    return false;
  }
}

export function useOfflineAttendance(sessionId: number) {
  const [pendingCount, setPendingCount] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const syncRef = useRef(false);

  const refreshPendingCount = useCallback(async () => {
    const queue = await readQueue();
    const count = queue.filter((r) => r.sessionId === sessionId).length;
    setPendingCount(count);
  }, [sessionId]);

  useEffect(() => {
    refreshPendingCount();
  }, [refreshPendingCount]);

  const enqueueOrMark = useCallback(
    async (
      studentId: number,
      status: "present" | "absent" | "leave",
      onlineAction: () => Promise<void>
    ) => {
      const online = await isOnline();
      if (online) {
        await onlineAction();
        await refreshPendingCount();
      } else {
        const queue = await readQueue();
        const existing = queue.find(
          (r) => r.sessionId === sessionId && r.studentId === studentId
        );
        if (existing) {
          existing.status = status;
          existing.timestamp = Date.now();
        } else {
          queue.push({
            id: `${sessionId}-${studentId}-${Date.now()}`,
            type: "mark",
            sessionId,
            studentId,
            status,
            timestamp: Date.now(),
          });
        }
        await writeQueue(queue);
        await refreshPendingCount();
      }
    },
    [sessionId, refreshPendingCount]
  );

  const syncPending = useCallback(async () => {
    if (syncRef.current) return;
    syncRef.current = true;
    setIsSyncing(true);
    try {
      const online = await isOnline();
      if (!online) return;

      const queue = await readQueue();
      const myRecords = queue.filter((r) => r.sessionId === sessionId);
      if (!myRecords.length) return;

      const errors: string[] = [];
      for (const record of myRecords) {
        try {
          await committeeApi.markAttendance(record.sessionId, record.studentId, record.status);
        } catch (e) {
          errors.push(record.id);
        }
      }

      const remaining = queue.filter(
        (r) => !(r.sessionId === sessionId && !errors.includes(r.id))
      );
      await writeQueue(remaining);
      await refreshPendingCount();
    } finally {
      syncRef.current = false;
      setIsSyncing(false);
    }
  }, [sessionId, refreshPendingCount]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") syncPending();
    });
    syncPending();
    return () => sub.remove();
  }, [syncPending]);

  return { pendingCount, isSyncing, enqueueOrMark, syncPending };
}
