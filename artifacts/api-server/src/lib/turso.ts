import { createClient, type Client } from "@libsql/client";

let _client: Client | null = null;

function getTursoClient(): Client | null {
  const url = process.env.TURSO_DATABASE_URL?.trim().replace(/\s+/g, "");
  const authToken = process.env.TURSO_AUTH_TOKEN?.trim();
  if (!url || !authToken) return null;
  if (!_client) {
    _client = createClient({ url, authToken });
  }
  return _client;
}

export async function ensureTursoSchema(): Promise<void> {
  const client = getTursoClient();
  if (!client) return;

  await client.executeMultiple(`
    CREATE TABLE IF NOT EXISTS archived_semesters (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pg_semester_id INTEGER NOT NULL UNIQUE,
      name TEXT NOT NULL,
      started_at TEXT,
      ended_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS archived_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pg_session_id INTEGER NOT NULL UNIQUE,
      pg_semester_id INTEGER NOT NULL,
      semester_name TEXT NOT NULL,
      tgm_id INTEGER NOT NULL,
      tgm_code TEXT NOT NULL,
      session_date TEXT NOT NULL,
      status TEXT NOT NULL,
      photo_url TEXT,
      latitude REAL,
      longitude REAL,
      submitted_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS archived_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      pg_record_id INTEGER NOT NULL UNIQUE,
      pg_session_id INTEGER NOT NULL,
      pg_semester_id INTEGER NOT NULL,
      semester_name TEXT NOT NULL,
      tgm_code TEXT NOT NULL,
      student_id INTEGER NOT NULL,
      ag_number TEXT NOT NULL,
      student_name TEXT NOT NULL,
      degree TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);
}

export interface TursoSemester {
  pgSemesterId: number;
  name: string;
  startedAt: Date | null;
  endedAt: Date | null;
}

export interface TursoSession {
  pgSessionId: number;
  pgSemesterId: number;
  semesterName: string;
  tgmId: number;
  tgmCode: string;
  sessionDate: Date;
  status: string;
  photoUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  submittedAt: Date | null;
}

export interface TursoRecord {
  pgRecordId: number;
  pgSessionId: number;
  pgSemesterId: number;
  semesterName: string;
  tgmCode: string;
  studentId: number;
  agNumber: string;
  studentName: string;
  degree: string;
  status: string;
}

export async function pushSemesterToTurso(
  semester: TursoSemester,
  sessions: TursoSession[],
  records: TursoRecord[]
): Promise<{ sessionsPushed: number; recordsPushed: number; error?: string }> {
  const client = getTursoClient();
  if (!client) return { sessionsPushed: 0, recordsPushed: 0, error: "Turso not configured" };

  try {
    await ensureTursoSchema();

    await client.execute({
      sql: `INSERT OR REPLACE INTO archived_semesters (pg_semester_id, name, started_at, ended_at)
            VALUES (?, ?, ?, ?)`,
      args: [
        semester.pgSemesterId,
        semester.name,
        semester.startedAt?.toISOString() ?? null,
        semester.endedAt?.toISOString() ?? null,
      ],
    });

    let sessionsPushed = 0;
    for (const s of sessions) {
      await client.execute({
        sql: `INSERT OR REPLACE INTO archived_sessions
              (pg_session_id, pg_semester_id, semester_name, tgm_id, tgm_code, session_date, status, photo_url, latitude, longitude, submitted_at)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          s.pgSessionId, s.pgSemesterId, s.semesterName,
          s.tgmId, s.tgmCode,
          s.sessionDate.toISOString(), s.status,
          s.photoUrl ?? null,
          s.latitude ?? null, s.longitude ?? null,
          s.submittedAt?.toISOString() ?? null,
        ],
      });
      sessionsPushed++;
    }

    let recordsPushed = 0;
    for (const r of records) {
      await client.execute({
        sql: `INSERT OR REPLACE INTO archived_records
              (pg_record_id, pg_session_id, pg_semester_id, semester_name, tgm_code, student_id, ag_number, student_name, degree, status)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          r.pgRecordId, r.pgSessionId, r.pgSemesterId, r.semesterName,
          r.tgmCode, r.studentId, r.agNumber, r.studentName, r.degree,
          r.status,
        ],
      });
      recordsPushed++;
    }

    return { sessionsPushed, recordsPushed };
  } catch (e: any) {
    return { sessionsPushed: 0, recordsPushed: 0, error: e.message };
  }
}
