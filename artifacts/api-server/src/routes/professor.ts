import { Router, type IRouter } from "express";
import {
  db,
  studentsTable,
  rolesTable,
  attendanceSessionsTable,
  attendanceRecordsTable,
  permissionsTable,
  tasksTable,
  taskAssigneesTable,
  fineSettingsTable,
  leaveRequestsTable,
  notificationsTable,
  tgmsTable,
  usersTable,
} from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { requireRole } from "../lib/auth";
import {
  CreateStudentBody,
  UpdateStudentBody,
  GetStudentParams,
  UpdateStudentParams,
  DeleteStudentParams,
  AssignRoleBody,
  RemoveRoleParams,
  CreateSessionBody,
  GetSessionParams,
  SubmitSessionParams,
  SubmitSessionBody,
  ListAttendanceRecordsParams,
  MarkAttendanceParams,
  MarkAttendanceBody,
  UpdateAttendanceRecordParams,
  UpdateAttendanceRecordBody,
  SetPermissionBody,
  CreateTaskBody,
  UpdateTaskBody,
  UpdateTaskParams,
  DeleteTaskParams,
  UpdateFineSettingsBody,
  UpdateLeaveRequestParams,
  UpdateLeaveRequestBody,
  SendNotificationBody,
  UploadStudentsBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

// --- TGM INFO ---
router.get("/professor/tgm", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth) return;
  if (!auth.tgmId) { res.status(404).json({ error: "No TGM assigned" }); return; }

  const [tgm] = await db.select().from(tgmsTable).where(eq(tgmsTable.id, auth.tgmId));
  if (!tgm) { res.status(404).json({ error: "TGM not found" }); return; }

  res.json({ id: tgm.id, code: tgm.code, day: tgm.day, time: tgm.time, venue: tgm.venue });
});

// --- STUDENTS ---
router.get("/professor/students", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth) return;

  const students = auth.tgmId
    ? await db.select().from(studentsTable).where(eq(studentsTable.tgmId, auth.tgmId))
    : [];

  const roles = auth.tgmId
    ? await db.select().from(rolesTable).where(eq(rolesTable.tgmId, auth.tgmId))
    : [];
  const roleMap = new Map(roles.map((r) => [r.studentId, r.roleName]));

  res.json(
    students.map((s) => ({
      id: s.id,
      agNumber: s.agNumber,
      name: s.name,
      email: s.email ?? null,
      phone: s.phone ?? null,
      degree: s.degree,
      semester: s.semester,
      tgmId: s.tgmId,
      role: roleMap.get(s.id) ?? null,
      isRegistered: s.isRegistered ?? null,
      createdAt: s.createdAt,
    }))
  );
});

router.post("/professor/students", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth || !auth.tgmId) {
    res.status(400).json({ error: "No TGM assigned" });
    return;
  }

  const parsed = CreateStudentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [student] = await db
    .insert(studentsTable)
    .values({ ...parsed.data, tgmId: auth.tgmId })
    .returning();

  res.status(201).json({
    id: student.id,
    agNumber: student.agNumber,
    name: student.name,
    email: student.email ?? null,
    phone: student.phone ?? null,
    degree: student.degree,
    semester: student.semester,
    tgmId: student.tgmId,
    role: null,
    isRegistered: student.isRegistered,
    createdAt: student.createdAt,
  });
});

router.post("/professor/students/upload", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth || !auth.tgmId) {
    res.status(400).json({ error: "No TGM assigned" });
    return;
  }

  const parsed = UploadStudentsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  let created = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (const row of parsed.data.rows as any[]) {
    try {
      const { agNumber, name, degree, semester, email, phone } = row;
      if (!agNumber || !name || !degree || semester == null) {
        errors.push(`Row missing fields: ${JSON.stringify(row)}`);
        skipped++;
        continue;
      }
      const existing = await db.select().from(studentsTable).where(eq(studentsTable.agNumber, agNumber));
      if (existing[0]) { skipped++; continue; }
      await db.insert(studentsTable).values({ agNumber, name, degree, semester: Number(semester), email: email ?? null, phone: phone ?? null, tgmId: auth.tgmId! });
      created++;
    } catch (e) {
      errors.push(String(e));
      skipped++;
    }
  }

  res.json({ created, skipped, errors });
});

router.get("/professor/students/:id", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth) return;

  const params = GetStudentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const students = await db.select().from(studentsTable).where(eq(studentsTable.id, params.data.id));
  const student = students[0];
  if (!student) {
    res.status(404).json({ error: "Student not found" });
    return;
  }

  const roles = await db.select().from(rolesTable).where(eq(rolesTable.studentId, student.id));
  const role = roles.find((r) => r.tgmId === student.tgmId);

  res.json({ ...student, role: role?.roleName ?? null, email: student.email ?? null, phone: student.phone ?? null, isRegistered: student.isRegistered });
});

router.patch("/professor/students/:id", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth) return;

  const params = UpdateStudentParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateStudentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [student] = await db.update(studentsTable).set(parsed.data).where(eq(studentsTable.id, params.data.id)).returning();
  if (!student) { res.status(404).json({ error: "Student not found" }); return; }

  res.json({ ...student, role: null, email: student.email ?? null, phone: student.phone ?? null, isRegistered: student.isRegistered });
});

router.delete("/professor/students/:id", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth) return;

  const params = DeleteStudentParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  await db.delete(studentsTable).where(eq(studentsTable.id, params.data.id));
  res.sendStatus(204);
});

// --- ROLES ---
router.get("/professor/roles", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth || !auth.tgmId) { res.json([]); return; }

  const roles = await db.select().from(rolesTable).where(eq(rolesTable.tgmId, auth.tgmId));
  const students = await db.select().from(studentsTable).where(eq(studentsTable.tgmId, auth.tgmId));
  const studentMap = new Map(students.map((s) => [s.id, s]));

  res.json(roles.map((r) => ({
    id: r.id,
    studentId: r.studentId,
    studentName: studentMap.get(r.studentId)?.name ?? "",
    agNumber: studentMap.get(r.studentId)?.agNumber ?? "",
    roleName: r.roleName,
    tgmId: r.tgmId,
    createdAt: r.createdAt,
  })));
});

router.post("/professor/roles", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth || !auth.tgmId) { res.status(400).json({ error: "No TGM assigned" }); return; }

  const parsed = AssignRoleBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  await db.delete(rolesTable).where(and(eq(rolesTable.tgmId, auth.tgmId), eq(rolesTable.roleName, parsed.data.roleName)));

  const [role] = await db.insert(rolesTable).values({ ...parsed.data, tgmId: auth.tgmId }).returning();
  const student = (await db.select().from(studentsTable).where(eq(studentsTable.id, parsed.data.studentId)))[0];

  res.status(201).json({
    id: role.id,
    studentId: role.studentId,
    studentName: student?.name ?? "",
    agNumber: student?.agNumber ?? "",
    roleName: role.roleName,
    tgmId: role.tgmId,
    createdAt: role.createdAt,
  });
});

router.delete("/professor/roles/:id", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth) return;

  const id = parseInt(Array.isArray(req.params.id) ? req.params.id[0] : req.params.id, 10);
  await db.delete(rolesTable).where(eq(rolesTable.id, id));
  res.sendStatus(204);
});

// --- SESSIONS ---
router.get("/professor/sessions", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth || !auth.tgmId) { res.json([]); return; }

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

router.post("/professor/sessions", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth || !auth.tgmId) { res.status(400).json({ error: "No TGM assigned" }); return; }

  const parsed = CreateSessionBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const [session] = await db.insert(attendanceSessionsTable).values({ tgmId: auth.tgmId, sessionDate: new Date(parsed.data.sessionDate) }).returning();

  res.status(201).json({
    id: session.id, tgmId: session.tgmId, tgmCode: null,
    sessionDate: session.sessionDate, status: session.status,
    photoUrl: null, latitude: null, longitude: null, submittedAt: null,
    presentCount: 0, absentCount: 0, leaveCount: 0, createdAt: session.createdAt,
  });
});

router.get("/professor/sessions/:id", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth) return;

  const params = GetSessionParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const sessions = await db.select().from(attendanceSessionsTable).where(eq(attendanceSessionsTable.id, params.data.id));
  const session = sessions[0];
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

router.post("/professor/sessions/:id/submit", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth) return;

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

// --- ATTENDANCE RECORDS ---
router.get("/professor/sessions/:sessionId/records", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth) return;

  const params = ListAttendanceRecordsParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const records = await db.select().from(attendanceRecordsTable).where(eq(attendanceRecordsTable.sessionId, params.data.sessionId));
  const students = await db.select().from(studentsTable);
  const studentMap = new Map(students.map((s) => [s.id, s]));

  res.json(records.map((r) => ({
    id: r.id, sessionId: r.sessionId, studentId: r.studentId,
    studentName: studentMap.get(r.studentId)?.name ?? null,
    agNumber: studentMap.get(r.studentId)?.agNumber ?? null,
    status: r.status, createdAt: r.createdAt,
  })));
});

router.post("/professor/sessions/:sessionId/records", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth) return;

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
    [record] = await db.insert(attendanceRecordsTable).values({ sessionId: params.data.sessionId, studentId: parsed.data.studentId, status: parsed.data.status }).returning();
  }

  const student = (await db.select().from(studentsTable).where(eq(studentsTable.id, parsed.data.studentId)))[0];

  res.status(201).json({
    id: record.id, sessionId: record.sessionId, studentId: record.studentId,
    studentName: student?.name ?? null, agNumber: student?.agNumber ?? null,
    status: record.status, createdAt: record.createdAt,
  });
});

router.patch("/professor/sessions/:sessionId/records/:id", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth) return;

  const params = UpdateAttendanceRecordParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const parsed = UpdateAttendanceRecordBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const session = (await db.select().from(attendanceSessionsTable).where(eq(attendanceSessionsTable.id, params.data.sessionId)))[0];
  if (!session) { res.status(404).json({ error: "Session not found" }); return; }

  const today = new Date(); today.setHours(0, 0, 0, 0);
  const sessionDay = new Date(session.sessionDate); sessionDay.setHours(0, 0, 0, 0);
  if (sessionDay.getTime() !== today.getTime()) {
    res.status(403).json({ error: "Attendance can only be edited on the same day" });
    return;
  }

  const [record] = await db.update(attendanceRecordsTable).set({ status: parsed.data.status }).where(eq(attendanceRecordsTable.id, params.data.id)).returning();
  if (!record) { res.status(404).json({ error: "Record not found" }); return; }

  const student = (await db.select().from(studentsTable).where(eq(studentsTable.id, record.studentId)))[0];
  res.json({
    id: record.id, sessionId: record.sessionId, studentId: record.studentId,
    studentName: student?.name ?? null, agNumber: student?.agNumber ?? null,
    status: record.status, createdAt: record.createdAt,
  });
});

// --- PERMISSIONS ---
router.get("/professor/permissions", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth || !auth.tgmId) { res.json([]); return; }

  const perms = await db.select().from(permissionsTable).where(eq(permissionsTable.tgmId, auth.tgmId));
  res.json(perms);
});

router.post("/professor/permissions", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth || !auth.tgmId) { res.status(400).json({ error: "No TGM assigned" }); return; }

  const parsed = SetPermissionBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const existing = await db.select().from(permissionsTable).where(and(eq(permissionsTable.tgmId, auth.tgmId), eq(permissionsTable.roleName, parsed.data.roleName)));

  let perm;
  if (existing[0]) {
    [perm] = await db.update(permissionsTable).set(parsed.data).where(eq(permissionsTable.id, existing[0].id)).returning();
  } else {
    [perm] = await db.insert(permissionsTable).values({ tgmId: auth.tgmId, ...parsed.data }).returning();
  }

  res.json(perm);
});

// --- TASKS ---
router.get("/professor/tasks", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth || !auth.tgmId) { res.json([]); return; }

  const tasks = await db.select().from(tasksTable).where(eq(tasksTable.tgmId, auth.tgmId));
  const assignees = await db.select().from(taskAssigneesTable);
  const students = await db.select().from(studentsTable);
  const studentMap = new Map(students.map((s) => [s.id, s]));

  res.json(tasks.map((t) => {
    const ta = assignees.filter((a) => a.taskId === t.id);
    return {
      id: t.id, tgmId: t.tgmId, title: t.title, description: t.description,
      assignedTo: ta.map((a) => a.studentId),
      assignedNames: ta.map((a) => studentMap.get(a.studentId)?.name ?? ""),
      status: t.status, dueDate: t.dueDate ?? null, createdAt: t.createdAt,
    };
  }));
});

router.post("/professor/tasks", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth || !auth.tgmId) { res.status(400).json({ error: "No TGM assigned" }); return; }

  const parsed = CreateTaskBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const [task] = await db.insert(tasksTable).values({ tgmId: auth.tgmId, title: parsed.data.title, description: parsed.data.description, dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : undefined }).returning();

  for (const studentId of parsed.data.assignedTo) {
    await db.insert(taskAssigneesTable).values({ taskId: task.id, studentId }).onConflictDoNothing();
  }

  res.status(201).json({
    id: task.id, tgmId: task.tgmId, title: task.title, description: task.description,
    assignedTo: parsed.data.assignedTo, assignedNames: [],
    status: task.status, dueDate: task.dueDate ?? null, createdAt: task.createdAt,
  });
});

router.patch("/professor/tasks/:id", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth) return;

  const params = UpdateTaskParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const parsed = UpdateTaskBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const updates: Record<string, unknown> = {};
  if (parsed.data.title != null) updates.title = parsed.data.title;
  if (parsed.data.description != null) updates.description = parsed.data.description;
  if (parsed.data.status != null) updates.status = parsed.data.status;
  if (parsed.data.dueDate != null) updates.dueDate = new Date(parsed.data.dueDate);

  const [task] = await db.update(tasksTable).set(updates).where(eq(tasksTable.id, params.data.id)).returning();
  if (!task) { res.status(404).json({ error: "Task not found" }); return; }

  if (parsed.data.assignedTo) {
    await db.delete(taskAssigneesTable).where(eq(taskAssigneesTable.taskId, task.id));
    for (const studentId of parsed.data.assignedTo) {
      await db.insert(taskAssigneesTable).values({ taskId: task.id, studentId });
    }
  }

  const assignees = await db.select().from(taskAssigneesTable).where(eq(taskAssigneesTable.taskId, task.id));
  const students = await db.select().from(studentsTable);
  const studentMap = new Map(students.map((s) => [s.id, s]));

  res.json({
    id: task.id, tgmId: task.tgmId, title: task.title, description: task.description,
    assignedTo: assignees.map((a) => a.studentId),
    assignedNames: assignees.map((a) => studentMap.get(a.studentId)?.name ?? ""),
    status: task.status, dueDate: task.dueDate ?? null, createdAt: task.createdAt,
  });
});

router.delete("/professor/tasks/:id", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth) return;

  const params = DeleteTaskParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  await db.delete(taskAssigneesTable).where(eq(taskAssigneesTable.taskId, params.data.id));
  await db.delete(tasksTable).where(eq(tasksTable.id, params.data.id));
  res.sendStatus(204);
});

// --- FINES ---
router.get("/professor/fines/settings", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth || !auth.tgmId) { res.status(400).json({ error: "No TGM assigned" }); return; }

  const settings = await db.select().from(fineSettingsTable).where(eq(fineSettingsTable.tgmId, auth.tgmId));
  if (!settings[0]) {
    const [newSettings] = await db.insert(fineSettingsTable).values({ tgmId: auth.tgmId }).returning();
    res.json(newSettings);
    return;
  }
  res.json(settings[0]);
});

router.patch("/professor/fines/settings", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth || !auth.tgmId) { res.status(400).json({ error: "No TGM assigned" }); return; }

  const parsed = UpdateFineSettingsBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const existing = await db.select().from(fineSettingsTable).where(eq(fineSettingsTable.tgmId, auth.tgmId));
  let settings;
  if (existing[0]) {
    [settings] = await db.update(fineSettingsTable).set(parsed.data).where(eq(fineSettingsTable.tgmId, auth.tgmId)).returning();
  } else {
    [settings] = await db.insert(fineSettingsTable).values({ tgmId: auth.tgmId, ...parsed.data }).returning();
  }
  res.json(settings);
});

router.get("/professor/fines", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth || !auth.tgmId) { res.json([]); return; }

  const students = await db.select().from(studentsTable).where(eq(studentsTable.tgmId, auth.tgmId));
  const roles = await db.select().from(rolesTable).where(eq(rolesTable.tgmId, auth.tgmId));
  const sessions = await db.select().from(attendanceSessionsTable).where(eq(attendanceSessionsTable.tgmId, auth.tgmId));
  const sessionIds = new Set(sessions.map((s) => s.id));
  const records = await db.select().from(attendanceRecordsTable);

  const settings = (await db.select().from(fineSettingsTable).where(eq(fineSettingsTable.tgmId, auth.tgmId)))[0];
  const finePerAbsence = settings?.finePerAbsence ?? 100;
  const managementMultiplier = settings?.managementMultiplier ?? 2;

  res.json(students.map((s) => {
    const studentRecords = records.filter((r) => r.studentId === s.id && sessionIds.has(r.sessionId));
    const absent = studentRecords.filter((r) => r.status === "absent").length;
    const role = roles.find((r) => r.studentId === s.id);
    const isManagement = !!role;
    return {
      studentId: s.id, agNumber: s.agNumber, name: s.name,
      totalAbsences: absent,
      fineAmount: absent * finePerAbsence * (isManagement ? managementMultiplier : 1),
      isManagementRole: isManagement, role: role?.roleName ?? null,
    };
  }));
});

// --- LEAVE REQUESTS ---
router.get("/professor/leave-requests", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth || !auth.tgmId) { res.json([]); return; }

  const requests = await db.select().from(leaveRequestsTable).where(eq(leaveRequestsTable.tgmId, auth.tgmId));
  const students = await db.select().from(studentsTable);
  const studentMap = new Map(students.map((s) => [s.id, s]));

  res.json(requests.map((r) => ({
    id: r.id, studentId: r.studentId,
    studentName: studentMap.get(r.studentId)?.name ?? null,
    agNumber: studentMap.get(r.studentId)?.agNumber ?? null,
    tgmId: r.tgmId, sessionId: r.sessionId ?? null,
    reason: r.reason, status: r.status, createdAt: r.createdAt,
  })));
});

router.patch("/professor/leave-requests/:id", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth) return;

  const params = UpdateLeaveRequestParams.safeParse(req.params);
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const parsed = UpdateLeaveRequestBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const [request] = await db.update(leaveRequestsTable).set({ status: parsed.data.status }).where(eq(leaveRequestsTable.id, params.data.id)).returning();
  if (!request) { res.status(404).json({ error: "Leave request not found" }); return; }

  const student = (await db.select().from(studentsTable).where(eq(studentsTable.id, request.studentId)))[0];
  res.json({
    id: request.id, studentId: request.studentId,
    studentName: student?.name ?? null, agNumber: student?.agNumber ?? null,
    tgmId: request.tgmId, sessionId: request.sessionId ?? null,
    reason: request.reason, status: request.status, createdAt: request.createdAt,
  });
});

// --- LIST NOTIFICATIONS ---
router.get("/professor/notifications", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth || !auth.tgmId) { res.json([]); return; }

  const notifications = await db
    .select()
    .from(notificationsTable)
    .where(eq(notificationsTable.tgmId, auth.tgmId));
  res.json(notifications.map((n) => ({
    id: n.id,
    tgmId: n.tgmId,
    title: n.title,
    message: n.message,
    type: n.type,
    target: (n as any).target ?? "students",
    createdAt: n.createdAt,
  })));
});

// --- SEND NOTIFICATIONS ---
router.post("/professor/notifications", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["professor", "admin"]);
  if (!auth || !auth.tgmId) { res.status(400).json({ error: "No TGM assigned" }); return; }

  const parsed = SendNotificationBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  await db.insert(notificationsTable).values({ tgmId: auth.tgmId, ...parsed.data });
  res.json({ success: true });
});

export default router;
