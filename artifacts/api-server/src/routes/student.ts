import { Router, type IRouter } from "express";
import {
  db,
  studentsTable,
  tgmsTable,
  usersTable,
  rolesTable,
  attendanceSessionsTable,
  attendanceRecordsTable,
  tasksTable,
  taskAssigneesTable,
  fineSettingsTable,
  leaveRequestsTable,
  notificationsTable,
} from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireRole } from "../lib/auth";
import {
  CompleteTaskParams,
  CreateLeaveRequestBody,
  CreateSessionBody,
  GetSessionParams,
  SubmitSessionParams,
  SubmitSessionBody,
  ListAttendanceRecordsParams,
  MarkAttendanceParams,
  MarkAttendanceBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

// Helper: get student record + committee role for the authenticated student user
async function getStudentWithRole(userId: number, tgmId: number | null) {
  const student = (await db.select().from(studentsTable).where(eq(studentsTable.userId, userId)))[0];
  if (!student || !tgmId) return { student: null, committeeRole: null };
  const role = (await db.select().from(rolesTable).where(
    and(eq(rolesTable.studentId, student.id), eq(rolesTable.tgmId, tgmId))
  ))[0];
  return { student, committeeRole: role?.roleName ?? null };
}

const ATTENDANCE_COMMITTEE_ROLES = ["president", "vice_president", "general_secretary"];
const SESSION_CREATE_ROLES = ["president"];

// ─── STUDENT PROFILE ────────────────────────────────────────────────────────

router.get("/student/profile", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["student"]);
  if (!auth) return;

  const students = await db.select().from(studentsTable).where(eq(studentsTable.userId, auth.userId));
  const student = students[0];
  if (!student) { res.status(404).json({ error: "Student not found" }); return; }

  const role = student.tgmId
    ? (await db.select().from(rolesTable).where(
        and(eq(rolesTable.studentId, student.id), eq(rolesTable.tgmId, student.tgmId))
      ))[0]
    : undefined;

  res.json({
    id: student.id, agNumber: student.agNumber, name: student.name,
    email: student.email ?? null, phone: student.phone ?? null,
    degree: student.degree, semester: student.semester, tgmId: student.tgmId,
    committeeRole: role?.roleName ?? null,
  });
});

// ─── STUDENT TGM INFO ────────────────────────────────────────────────────────

router.get("/student/tgm-info", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["student"]);
  if (!auth || !auth.tgmId) { res.status(404).json({ error: "No TGM assigned" }); return; }

  const tgm = (await db.select().from(tgmsTable).where(eq(tgmsTable.id, auth.tgmId)))[0];
  if (!tgm) { res.status(404).json({ error: "TGM not found" }); return; }

  const professor = tgm.professorId
    ? (await db.select().from(usersTable).where(eq(usersTable.id, tgm.professorId)))[0]
    : undefined;

  const presidentRole = (await db.select().from(rolesTable).where(and(eq(rolesTable.tgmId, auth.tgmId), eq(rolesTable.roleName, "president"))))[0];
  const president = presidentRole
    ? (await db.select().from(studentsTable).where(eq(studentsTable.id, presidentRole.studentId)))[0]
    : undefined;

  res.json({
    tgmCode: tgm.code, day: tgm.day, time: tgm.time, venue: tgm.venue,
    professorName: professor?.name ?? null,
    professorPhone: null,
    presidentName: president?.name ?? null,
    presidentPhone: president?.phone ?? null,
  });
});

// ─── STUDENT ATTENDANCE ──────────────────────────────────────────────────────

router.get("/student/attendance", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["student"]);
  if (!auth) return;

  const student = (await db.select().from(studentsTable).where(eq(studentsTable.userId, auth.userId)))[0];
  if (!student) { res.json([]); return; }

  let sessions: (typeof attendanceSessionsTable.$inferSelect)[] = [];
  if (student.tgmId) {
    sessions = await db.select().from(attendanceSessionsTable).where(eq(attendanceSessionsTable.tgmId, student.tgmId));
  }

  const records = await db.select().from(attendanceRecordsTable).where(eq(attendanceRecordsTable.studentId, student.id));
  const recordMap = new Map(records.map((r: any) => [r.sessionId, r] as [number, any]));

  res.json(sessions.map((s: any) => ({
    sessionId: s.id,
    sessionDate: s.sessionDate,
    status: recordMap.get(s.id)?.status ?? "absent",
  })));
});

// ─── STUDENT TASKS ───────────────────────────────────────────────────────────

router.get("/student/tasks", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["student"]);
  if (!auth) return;

  const student = (await db.select().from(studentsTable).where(eq(studentsTable.userId, auth.userId)))[0];
  if (!student) { res.json([]); return; }

  const assignees = await db.select().from(taskAssigneesTable).where(eq(taskAssigneesTable.studentId, student.id));
  if (!assignees.length) { res.json([]); return; }

  const taskIds = assignees.map((a: any) => a.taskId);
  const allAssignees = await db.select().from(taskAssigneesTable);
  const tasks = await db.select().from(tasksTable);
  const filteredTasks = tasks.filter((t: any) => taskIds.includes(t.id));

  res.json(filteredTasks.map((t: any) => {
    const ta = allAssignees.filter((a: any) => a.taskId === t.id);
    return {
      id: t.id, tgmId: t.tgmId, title: t.title, description: t.description,
      assignedTo: ta.map((a: any) => a.studentId), assignedNames: [],
      status: t.status, dueDate: t.dueDate ?? null, createdAt: t.createdAt,
    };
  }));
});

router.post("/student/tasks/:id/complete", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["student"]);
  if (!auth) return;

  const params = CompleteTaskParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const [task] = await db.update(tasksTable).set({ status: "completed" }).where(eq(tasksTable.id, params.data.id)).returning();
  if (!task) { res.status(404).json({ error: "Task not found" }); return; }

  const assignees = await db.select().from(taskAssigneesTable).where(eq(taskAssigneesTable.taskId, task.id));
  res.json({
    id: task.id, tgmId: task.tgmId, title: task.title, description: task.description,
    assignedTo: assignees.map((a: any) => a.studentId), assignedNames: [],
    status: task.status, dueDate: task.dueDate ?? null, createdAt: task.createdAt,
  });
});

// ─── STUDENT FINES ───────────────────────────────────────────────────────────

router.get("/student/fines", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["student"]);
  if (!auth || !auth.tgmId) { res.json({ totalAbsences: 0, finePerAbsence: 100, totalFine: 0, isManagementRole: false }); return; }

  const student = (await db.select().from(studentsTable).where(eq(studentsTable.userId, auth.userId)))[0];
  if (!student) { res.status(404).json({ error: "Student not found" }); return; }

  const sessions = await db.select().from(attendanceSessionsTable).where(eq(attendanceSessionsTable.tgmId, auth.tgmId));
  const sessionIds = new Set(sessions.map((s: any) => s.id));
  const records = await db.select().from(attendanceRecordsTable).where(eq(attendanceRecordsTable.studentId, student.id));
  const tgmRecords = records.filter((r: any) => sessionIds.has(r.sessionId));
  const absent = tgmRecords.filter((r: any) => r.status === "absent").length;

  const role = (await db.select().from(rolesTable).where(and(eq(rolesTable.studentId, student.id), eq(rolesTable.tgmId, auth.tgmId))))[0];
  const isManagement = !!role;

  const settings = (await db.select().from(fineSettingsTable).where(eq(fineSettingsTable.tgmId, auth.tgmId)))[0];
  const finePerAbsence = settings?.finePerAbsence ?? 100;
  const multiplier = isManagement ? (settings?.managementMultiplier ?? 2) : 1;

  res.json({
    totalAbsences: absent,
    finePerAbsence,
    totalFine: absent * finePerAbsence * multiplier,
    isManagementRole: isManagement,
  });
});

// ─── STUDENT LEAVE REQUESTS ──────────────────────────────────────────────────

router.get("/student/leave-requests", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["student"]);
  if (!auth) return;

  const student = (await db.select().from(studentsTable).where(eq(studentsTable.userId, auth.userId)))[0];
  if (!student) { res.json([]); return; }

  const requests = await db.select().from(leaveRequestsTable).where(eq(leaveRequestsTable.studentId, student.id));
  res.json(requests.map((r: any) => ({
    id: r.id, studentId: r.studentId, studentName: student.name, agNumber: student.agNumber,
    tgmId: r.tgmId, sessionId: r.sessionId ?? null, reason: r.reason, status: r.status, createdAt: r.createdAt,
  })));
});

router.post("/student/leave-requests", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["student"]);
  if (!auth || !auth.tgmId) { res.status(400).json({ error: "No TGM assigned" }); return; }

  const parsed = CreateLeaveRequestBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const student = (await db.select().from(studentsTable).where(eq(studentsTable.userId, auth.userId)))[0];
  if (!student) { res.status(404).json({ error: "Student not found" }); return; }

  const [request] = await db.insert(leaveRequestsTable).values({
    studentId: student.id, tgmId: auth.tgmId,
    reason: parsed.data.reason,
    sessionId: parsed.data.sessionId ?? null,
  }).returning();

  res.status(201).json({
    id: request.id, studentId: request.studentId, studentName: student.name, agNumber: student.agNumber,
    tgmId: request.tgmId, sessionId: request.sessionId ?? null,
    reason: request.reason, status: request.status, createdAt: request.createdAt,
  });
});

// ─── STUDENT NOTIFICATIONS ───────────────────────────────────────────────────

router.get("/student/notifications", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["student"]);
  if (!auth || !auth.tgmId) { res.json([]); return; }

  const notifications = await db.select().from(notificationsTable).where(eq(notificationsTable.tgmId, auth.tgmId));
  res.json(notifications);
});

// ─── COMMITTEE ATTENDANCE MANAGEMENT ────────────────────────────────────────
// Only accessible to students with president, vice_president, or general_secretary roles

router.get("/student/committee/students", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["student"]);
  if (!auth || !auth.tgmId) { res.status(403).json({ error: "Forbidden" }); return; }

  const { student, committeeRole } = await getStudentWithRole(auth.userId, auth.tgmId);
  if (!student || !committeeRole || !ATTENDANCE_COMMITTEE_ROLES.includes(committeeRole)) {
    res.status(403).json({ error: "Requires committee role" });
    return;
  }

  const students = await db.select().from(studentsTable).where(eq(studentsTable.tgmId, auth.tgmId));
  const roles = await db.select().from(rolesTable).where(eq(rolesTable.tgmId, auth.tgmId));
  const roleMap = new Map(roles.map((r) => [r.studentId, r.roleName]));

  res.json(students.map((s) => ({
    id: s.id,
    agNumber: s.agNumber,
    name: s.name,
    email: s.email ?? null,
    phone: s.phone ?? null,
    degree: s.degree,
    semester: s.semester,
    tgmId: s.tgmId,
    role: roleMap.get(s.id) ?? null,
  })));
});

router.get("/student/committee/sessions", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["student"]);
  if (!auth || !auth.tgmId) { res.status(403).json({ error: "Forbidden" }); return; }

  const { student, committeeRole } = await getStudentWithRole(auth.userId, auth.tgmId);
  if (!student || !committeeRole || !ATTENDANCE_COMMITTEE_ROLES.includes(committeeRole)) {
    res.status(403).json({ error: "Requires committee role (president, vice_president, or general_secretary)" });
    return;
  }

  const sessions = await db.select().from(attendanceSessionsTable).where(eq(attendanceSessionsTable.tgmId, auth.tgmId));
  const records = await db.select().from(attendanceRecordsTable);
  const tgm = (await db.select().from(tgmsTable).where(eq(tgmsTable.id, auth.tgmId)))[0];

  res.json(sessions.map((s) => {
    const sRecords = records.filter((r) => r.sessionId === s.id);
    return {
      id: s.id, tgmId: s.tgmId, tgmCode: tgm?.code ?? null,
      sessionDate: s.sessionDate, status: s.status,
      photoUrl: s.photoUrl ?? null, latitude: s.latitude ?? null, longitude: s.longitude ?? null,
      submittedAt: s.submittedAt ?? null,
      presentCount: sRecords.filter((r) => r.status === "present").length,
      absentCount: sRecords.filter((r) => r.status === "absent").length,
      leaveCount: sRecords.filter((r) => r.status === "leave").length,
      createdAt: s.createdAt,
    };
  }));
});

router.post("/student/committee/sessions", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["student"]);
  if (!auth || !auth.tgmId) { res.status(403).json({ error: "Forbidden" }); return; }

  const { student, committeeRole } = await getStudentWithRole(auth.userId, auth.tgmId);
  if (!student || !committeeRole || !SESSION_CREATE_ROLES.includes(committeeRole)) {
    res.status(403).json({ error: "Only the TGM president can create sessions" });
    return;
  }

  const parsed = CreateSessionBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const [session] = await db.insert(attendanceSessionsTable)
    .values({ tgmId: auth.tgmId, sessionDate: new Date(parsed.data.sessionDate) })
    .returning();

  res.status(201).json({
    id: session.id, tgmId: session.tgmId, tgmCode: null,
    sessionDate: session.sessionDate, status: session.status,
    photoUrl: null, latitude: null, longitude: null, submittedAt: null,
    presentCount: 0, absentCount: 0, leaveCount: 0, createdAt: session.createdAt,
  });
});

router.get("/student/committee/sessions/:id", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["student"]);
  if (!auth || !auth.tgmId) { res.status(403).json({ error: "Forbidden" }); return; }

  const { student, committeeRole } = await getStudentWithRole(auth.userId, auth.tgmId);
  if (!student || !committeeRole || !ATTENDANCE_COMMITTEE_ROLES.includes(committeeRole)) {
    res.status(403).json({ error: "Requires committee role" });
    return;
  }

  const params = GetSessionParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const session = (await db.select().from(attendanceSessionsTable).where(eq(attendanceSessionsTable.id, params.data.id)))[0];
  if (!session) { res.status(404).json({ error: "Session not found" }); return; }

  const records = await db.select().from(attendanceRecordsTable).where(eq(attendanceRecordsTable.sessionId, session.id));
  const tgm = (await db.select().from(tgmsTable).where(eq(tgmsTable.id, session.tgmId)))[0];

  res.json({
    id: session.id, tgmId: session.tgmId, tgmCode: tgm?.code ?? null,
    sessionDate: session.sessionDate, status: session.status,
    photoUrl: session.photoUrl ?? null, latitude: session.latitude ?? null, longitude: session.longitude ?? null,
    submittedAt: session.submittedAt ?? null,
    presentCount: records.filter((r) => r.status === "present").length,
    absentCount: records.filter((r) => r.status === "absent").length,
    leaveCount: records.filter((r) => r.status === "leave").length,
    createdAt: session.createdAt,
  });
});

router.get("/student/committee/sessions/:sessionId/records", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["student"]);
  if (!auth || !auth.tgmId) { res.status(403).json({ error: "Forbidden" }); return; }

  const { student, committeeRole } = await getStudentWithRole(auth.userId, auth.tgmId);
  if (!student || !committeeRole || !ATTENDANCE_COMMITTEE_ROLES.includes(committeeRole)) {
    res.status(403).json({ error: "Requires committee role" });
    return;
  }

  const sessionId = parseInt(req.params.sessionId, 10);
  if (isNaN(sessionId)) { res.status(400).json({ error: "Invalid sessionId" }); return; }

  const records = await db.select().from(attendanceRecordsTable).where(eq(attendanceRecordsTable.sessionId, sessionId));
  const students = await db.select().from(studentsTable);
  const studentMap = new Map(students.map((s) => [s.id, s]));

  res.json(records.map((r) => ({
    id: r.id, sessionId: r.sessionId, studentId: r.studentId,
    studentName: studentMap.get(r.studentId)?.name ?? null,
    agNumber: studentMap.get(r.studentId)?.agNumber ?? null,
    status: r.status, createdAt: r.createdAt,
  })));
});

router.post("/student/committee/sessions/:sessionId/records", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["student"]);
  if (!auth || !auth.tgmId) { res.status(403).json({ error: "Forbidden" }); return; }

  const { student, committeeRole } = await getStudentWithRole(auth.userId, auth.tgmId);
  if (!student || !committeeRole || !ATTENDANCE_COMMITTEE_ROLES.includes(committeeRole)) {
    res.status(403).json({ error: "Requires committee role" });
    return;
  }

  const params = MarkAttendanceParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const parsed = MarkAttendanceBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const existing = await db.select().from(attendanceRecordsTable)
    .where(and(eq(attendanceRecordsTable.sessionId, params.data.sessionId), eq(attendanceRecordsTable.studentId, parsed.data.studentId)));

  let record;
  if (existing[0]) {
    [record] = await db.update(attendanceRecordsTable).set({ status: parsed.data.status }).where(eq(attendanceRecordsTable.id, existing[0].id)).returning();
  } else {
    [record] = await db.insert(attendanceRecordsTable).values({
      sessionId: params.data.sessionId, studentId: parsed.data.studentId, status: parsed.data.status
    }).returning();
  }

  const st = (await db.select().from(studentsTable).where(eq(studentsTable.id, parsed.data.studentId)))[0];
  res.status(201).json({
    id: record.id, sessionId: record.sessionId, studentId: record.studentId,
    studentName: st?.name ?? null, agNumber: st?.agNumber ?? null,
    status: record.status, createdAt: record.createdAt,
  });
});

router.post("/student/committee/sessions/:id/submit", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["student"]);
  if (!auth || !auth.tgmId) { res.status(403).json({ error: "Forbidden" }); return; }

  const { student, committeeRole } = await getStudentWithRole(auth.userId, auth.tgmId);
  if (!student || !committeeRole || !ATTENDANCE_COMMITTEE_ROLES.includes(committeeRole)) {
    res.status(403).json({ error: "Requires committee role" });
    return;
  }

  const params = SubmitSessionParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const parsed = SubmitSessionBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const [session] = await db.update(attendanceSessionsTable)
    .set({ status: "submitted", photoUrl: parsed.data.photoUrl, latitude: parsed.data.latitude, longitude: parsed.data.longitude, submittedAt: new Date() })
    .where(eq(attendanceSessionsTable.id, params.data.id))
    .returning();

  if (!session) { res.status(404).json({ error: "Session not found" }); return; }

  const records = await db.select().from(attendanceRecordsTable).where(eq(attendanceRecordsTable.sessionId, session.id));
  res.json({
    id: session.id, tgmId: session.tgmId, tgmCode: null,
    sessionDate: session.sessionDate, status: session.status,
    photoUrl: session.photoUrl ?? null, latitude: session.latitude ?? null, longitude: session.longitude ?? null,
    submittedAt: session.submittedAt ?? null,
    presentCount: records.filter((r) => r.status === "present").length,
    absentCount: records.filter((r) => r.status === "absent").length,
    leaveCount: records.filter((r) => r.status === "leave").length,
    createdAt: session.createdAt,
  });
});

export default router;
