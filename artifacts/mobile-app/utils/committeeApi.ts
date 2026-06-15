import AsyncStorage from "@react-native-async-storage/async-storage";

const TOKEN_KEY = "tgm_token";

async function getHeaders() {
  const token = await AsyncStorage.getItem(TOKEN_KEY);
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function baseUrl() {
  return `https://${process.env.EXPO_PUBLIC_DOMAIN}`;
}

async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${baseUrl()}${path}`, {
    headers: await getHeaders(),
  });
  const json = await res.json();
  if (!res.ok) throw { status: res.status, data: json };
  return json as T;
}

async function apiPost<T>(path: string, body?: object): Promise<T> {
  const res = await fetch(`${baseUrl()}${path}`, {
    method: "POST",
    headers: await getHeaders(),
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  if (!res.ok) throw { status: res.status, data: json };
  return json as T;
}

export type AttendanceStatus = "present" | "absent" | "leave";

export interface CommitteeSession {
  id: number;
  tgmId: number;
  tgmCode: string | null;
  sessionDate: string;
  status: string;
  photoUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  submittedAt: string | null;
  presentCount: number;
  absentCount: number;
  leaveCount: number;
  createdAt: string;
}

export interface AttendanceRecord {
  id: number;
  sessionId: number;
  studentId: number;
  studentName: string | null;
  agNumber: string | null;
  status: AttendanceStatus;
  createdAt: string;
}

export interface TgmStudent {
  id: number;
  agNumber: string;
  name: string;
  email: string | null;
  phone: string | null;
  degree: string;
  semester: number;
  tgmId: number | null;
  role: string | null;
}

export const committeeApi = {
  listSessions: () =>
    apiGet<CommitteeSession[]>("/api/student/committee/sessions"),

  createSession: (sessionDate: string) =>
    apiPost<CommitteeSession>("/api/student/committee/sessions", { sessionDate }),

  getSession: (id: number) =>
    apiGet<CommitteeSession>(`/api/student/committee/sessions/${id}`),

  listStudents: () =>
    apiGet<TgmStudent[]>("/api/student/committee/students"),

  listRecords: (sessionId: number) =>
    apiGet<AttendanceRecord[]>(`/api/student/committee/sessions/${sessionId}/records`),

  markAttendance: (sessionId: number, studentId: number, status: AttendanceStatus) =>
    apiPost<AttendanceRecord>(`/api/student/committee/sessions/${sessionId}/records`, { studentId, status }),

  submitSession: (id: number, payload: { photoUrl: string; latitude: number; longitude: number }) =>
    apiPost<CommitteeSession>(`/api/student/committee/sessions/${id}/submit`, payload),
};
