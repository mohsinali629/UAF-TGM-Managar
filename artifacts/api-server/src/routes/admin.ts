import { Router, type IRouter } from "express";
import { db, usersTable, tgmsTable, studentsTable, attendanceSessionsTable, attendanceRecordsTable, rolesTable, fineSettingsTable } from "@workspace/db";
import { eq, sql, and, isNull } from "drizzle-orm";
import { hashPassword } from "../lib/auth";
import { requireRole } from "../lib/auth";
import {
  CreateProfessorBody,
  UpdateProfessorBody,
  GetProfessorParams,
  UpdateProfessorParams,
  DeleteProfessorParams,
  CreateTgmBody,
  UpdateTgmBody,
  GetTgmParams,
  UpdateTgmParams,
  DeleteTgmParams,
  UploadProfessorsBody,
  GetAttendanceReportQueryParams,
  GetFineReportQueryParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

// --- PROFESSORS ---
router.get("/admin/professors", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const profs = await db
    .select({
      id: usersTable.id,
      name: usersTable.name,
      email: usersTable.email,
      createdAt: usersTable.createdAt,
      tgmId: usersTable.tgmId,
    })
    .from(usersTable)
    .where(eq(usersTable.role, "professor"));

  const tgms = await db.select().from(tgmsTable);
  const tgmMap = new Map(tgms.map((t) => [t.id, t]));

  const result = profs.map((p) => {
    const tgm = p.tgmId ? tgmMap.get(p.tgmId) : undefined;
    return {
      id: p.id,
      name: p.name,
      email: p.email ?? "",
      phone: "",
      tgmCode: tgm?.code ?? "",
      tgmId: p.tgmId ?? null,
      createdAt: p.createdAt,
    };
  });

  res.json(result);
});

router.post("/admin/professors", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const parsed = CreateProfessorBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { name, email, phone, tgmCode, temporaryPassword } = parsed.data;

  const tgms = await db.select().from(tgmsTable).where(eq(tgmsTable.code, tgmCode));
  const tgm = tgms[0];

  const [user] = await db
    .insert(usersTable)
    .values({
      name,
      email,
      phone: phone ?? null,
      passwordHash: hashPassword(temporaryPassword),
      role: "professor",
      mustChangePassword: true,
      tgmId: tgm?.id ?? null,
    })
    .returning();

  res.status(201).json({
    id: user.id,
    name: user.name,
    email: user.email ?? "",
    phone,
    tgmCode,
    tgmId: user.tgmId ?? null,
    createdAt: user.createdAt,
  });
});

router.post("/admin/professors/upload", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const parsed = UploadProfessorsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  let created = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (const row of parsed.data.rows as any[]) {
    try {
      const { name, email, phone, tgmCode, temporaryPassword } = row;
      if (!name || !email || !tgmCode || !temporaryPassword) {
        errors.push(`Row missing required fields: ${JSON.stringify(row)}`);
        skipped++;
        continue;
      }
      const existing = await db.select().from(usersTable).where(eq(usersTable.email, email));
      if (existing[0]) {
        skipped++;
        continue;
      }
      const tgms = await db.select().from(tgmsTable).where(eq(tgmsTable.code, tgmCode));
      await db.insert(usersTable).values({
        name,
        email,
        phone: phone ?? null,
        passwordHash: hashPassword(temporaryPassword),
        role: "professor",
        mustChangePassword: true,
        tgmId: tgms[0]?.id ?? null,
      });
      created++;
    } catch (e) {
      errors.push(String(e));
      skipped++;
    }
  }

  res.json({ created, skipped, errors });
});

router.get("/admin/professors/:id", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const params = GetProfessorParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const users = await db.select().from(usersTable).where(eq(usersTable.id, params.data.id));
  const user = users[0];
  if (!user || user.role !== "professor") {
    res.status(404).json({ error: "Professor not found" });
    return;
  }

  const tgm = user.tgmId ? (await db.select().from(tgmsTable).where(eq(tgmsTable.id, user.tgmId)))[0] : undefined;

  res.json({
    id: user.id,
    name: user.name,
    email: user.email ?? "",
    phone: "",
    tgmCode: tgm?.code ?? "",
    tgmId: user.tgmId ?? null,
    createdAt: user.createdAt,
  });
});

router.patch("/admin/professors/:id", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const params = UpdateProfessorParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateProfessorBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const updates: Record<string, unknown> = {};
  if (parsed.data.name) updates.name = parsed.data.name;
  if (parsed.data.email) updates.email = parsed.data.email;

  let tgmId: number | null | undefined = undefined;
  if (parsed.data.tgmCode) {
    const tgms = await db.select().from(tgmsTable).where(eq(tgmsTable.code, parsed.data.tgmCode));
    tgmId = tgms[0]?.id ?? null;
    updates.tgmId = tgmId;
  }

  const [user] = await db.update(usersTable).set(updates).where(eq(usersTable.id, params.data.id)).returning();
  if (!user) {
    res.status(404).json({ error: "Professor not found" });
    return;
  }

  const tgm = user.tgmId ? (await db.select().from(tgmsTable).where(eq(tgmsTable.id, user.tgmId)))[0] : undefined;

  res.json({
    id: user.id,
    name: user.name,
    email: user.email ?? "",
    phone: "",
    tgmCode: tgm?.code ?? "",
    tgmId: user.tgmId ?? null,
    createdAt: user.createdAt,
  });
});

router.delete("/admin/professors/:id", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const params = DeleteProfessorParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  await db.delete(usersTable).where(eq(usersTable.id, params.data.id));
  res.sendStatus(204);
});

// --- TGMS ---
router.get("/admin/tgms", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const tgms = await db.select().from(tgmsTable);
  const profs = await db.select().from(usersTable).where(eq(usersTable.role, "professor"));
  const profMap = new Map(profs.map((p) => [p.id, p]));

  const studentCounts = await db
    .select({ tgmId: studentsTable.tgmId, count: sql<number>`count(*)::int` })
    .from(studentsTable)
    .groupBy(studentsTable.tgmId);
  const countMap = new Map(studentCounts.map((r) => [r.tgmId, r.count]));

  const result = tgms.map((t) => ({
    id: t.id,
    code: t.code,
    professorId: t.professorId ?? null,
    professorName: t.professorId ? (profMap.get(t.professorId)?.name ?? null) : null,
    day: t.day,
    time: t.time,
    venue: t.venue,
    studentCount: countMap.get(t.id) ?? 0,
    createdAt: t.createdAt,
  }));

  res.json(result);
});

router.post("/admin/tgms", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const parsed = CreateTgmBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [tgm] = await db.insert(tgmsTable).values(parsed.data).returning();

  if (parsed.data.professorId) {
    await db.update(usersTable).set({ tgmId: tgm.id }).where(eq(usersTable.id, parsed.data.professorId as number));
  }

  res.status(201).json({
    id: tgm.id,
    code: tgm.code,
    professorId: tgm.professorId ?? null,
    professorName: null,
    day: tgm.day,
    time: tgm.time,
    venue: tgm.venue,
    studentCount: 0,
    createdAt: tgm.createdAt,
  });
});

router.get("/admin/tgms/:id", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const params = GetTgmParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const tgms = await db.select().from(tgmsTable).where(eq(tgmsTable.id, params.data.id));
  const tgm = tgms[0];
  if (!tgm) {
    res.status(404).json({ error: "TGM not found" });
    return;
  }

  const prof = tgm.professorId
    ? (await db.select().from(usersTable).where(eq(usersTable.id, tgm.professorId)))[0]
    : undefined;

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(studentsTable)
    .where(eq(studentsTable.tgmId, tgm.id));

  res.json({
    id: tgm.id,
    code: tgm.code,
    professorId: tgm.professorId ?? null,
    professorName: prof?.name ?? null,
    day: tgm.day,
    time: tgm.time,
    venue: tgm.venue,
    studentCount: countRow?.count ?? 0,
    createdAt: tgm.createdAt,
  });
});

router.patch("/admin/tgms/:id", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const params = UpdateTgmParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateTgmBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [tgm] = await db.update(tgmsTable).set(parsed.data).where(eq(tgmsTable.id, params.data.id)).returning();
  if (!tgm) {
    res.status(404).json({ error: "TGM not found" });
    return;
  }

  if (parsed.data.professorId) {
    await db.update(usersTable).set({ tgmId: tgm.id }).where(eq(usersTable.id, parsed.data.professorId as number));
  }

  const prof = tgm.professorId
    ? (await db.select().from(usersTable).where(eq(usersTable.id, tgm.professorId)))[0]
    : undefined;

  res.json({
    id: tgm.id,
    code: tgm.code,
    professorId: tgm.professorId ?? null,
    professorName: prof?.name ?? null,
    day: tgm.day,
    time: tgm.time,
    venue: tgm.venue,
    studentCount: null,
    createdAt: tgm.createdAt,
  });
});

router.delete("/admin/tgms/:id", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const params = DeleteTgmParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  await db.delete(tgmsTable).where(eq(tgmsTable.id, params.data.id));
  res.sendStatus(204);
});

// --- TGM SESSIONS (admin view) ---
router.get("/admin/tgms/:tgmId/sessions", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const tgmId = parseInt(req.params.tgmId, 10);
  if (isNaN(tgmId)) { res.status(400).json({ error: "Invalid tgmId" }); return; }

  const sessions = await db.select().from(attendanceSessionsTable).where(eq(attendanceSessionsTable.tgmId, tgmId));
  const tgm = (await db.select().from(tgmsTable).where(eq(tgmsTable.id, tgmId)))[0];
  const records = await db.select().from(attendanceRecordsTable);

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

// --- DASHBOARD ---
router.get("/admin/dashboard/summary", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const [tgmCount] = await db.select({ count: sql<number>`count(*)::int` }).from(tgmsTable);
  const [profCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(usersTable)
    .where(eq(usersTable.role, "professor"));
  const [studentCount] = await db.select({ count: sql<number>`count(*)::int` }).from(studentsTable);
  const [sessionCount] = await db.select({ count: sql<number>`count(*)::int` }).from(attendanceSessionsTable);

  const records = await db.select({ status: attendanceRecordsTable.status }).from(attendanceRecordsTable);
  const present = records.filter((r) => r.status === "present").length;
  const avgRate = records.length > 0 ? (present / records.length) * 100 : 0;

  const recentSessions = await db
    .select()
    .from(attendanceSessionsTable)
    .orderBy(sql`created_at desc`)
    .limit(5);

  res.json({
    totalTgms: tgmCount?.count ?? 0,
    totalProfessors: profCount?.count ?? 0,
    totalStudents: studentCount?.count ?? 0,
    totalSessions: sessionCount?.count ?? 0,
    avgAttendanceRate: Math.round(avgRate * 10) / 10,
    recentSessions: recentSessions.map((s) => ({
      id: s.id,
      tgmId: s.tgmId,
      tgmCode: null,
      sessionDate: s.sessionDate,
      status: s.status,
      photoUrl: s.photoUrl ?? null,
      latitude: s.latitude ?? null,
      longitude: s.longitude ?? null,
      submittedAt: s.submittedAt ?? null,
      presentCount: null,
      absentCount: null,
      leaveCount: null,
      createdAt: s.createdAt,
    })),
  });
});

router.get("/admin/attendance/overview", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const tgms = await db.select().from(tgmsTable);
  const profs = await db.select().from(usersTable).where(eq(usersTable.role, "professor"));
  const profMap = new Map(profs.map((p) => [p.id, p]));

  const sessions = await db.select().from(attendanceSessionsTable);
  const records = await db.select().from(attendanceRecordsTable);

  const result = tgms.map((t) => {
    const tgmSessions = sessions.filter((s) => s.tgmId === t.id);
    const sessionIds = new Set(tgmSessions.map((s) => s.id));
    const tgmRecords = records.filter((r) => sessionIds.has(r.sessionId));
    const present = tgmRecords.filter((r) => r.status === "present").length;
    const rate = tgmRecords.length > 0 ? (present / tgmRecords.length) * 100 : 0;

    let status: "green" | "yellow" | "orange" | "red" = "red";
    if (rate >= 75) status = "green";
    else if (rate >= 51) status = "yellow";
    else if (rate >= 40) status = "orange";

    const lastSession = tgmSessions.sort((a, b) => +b.sessionDate - +a.sessionDate)[0];

    return {
      tgmId: t.id,
      tgmCode: t.code,
      professorName: t.professorId ? (profMap.get(t.professorId)?.name ?? null) : null,
      venue: t.venue ?? null,
      attendanceRate: Math.round(rate * 10) / 10,
      status,
      totalSessions: tgmSessions.length,
      lastSession: lastSession?.sessionDate ?? null,
    };
  });

  res.json(result);
});

router.get("/admin/reports/attendance", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const queryParams = GetAttendanceReportQueryParams.safeParse(req.query);
  const tgmId = queryParams.success ? queryParams.data.tgmId : undefined;

  const students = await db.select().from(studentsTable);
  const tgms = await db.select().from(tgmsTable);
  const tgmMap = new Map(tgms.map((t) => [t.id, t]));

  const filteredStudents = tgmId ? students.filter((s) => s.tgmId === tgmId) : students;

  const sessions = await db.select().from(attendanceSessionsTable);
  const records = await db.select().from(attendanceRecordsTable);

  const result = filteredStudents.map((s) => {
    const tgmSessions = sessions.filter((sess) => sess.tgmId === s.tgmId);
    const sessionIds = new Set(tgmSessions.map((sess) => sess.id));
    const studentRecords = records.filter((r) => r.studentId === s.id && sessionIds.has(r.sessionId));
    const present = studentRecords.filter((r) => r.status === "present").length;
    const absent = studentRecords.filter((r) => r.status === "absent").length;
    const leave = studentRecords.filter((r) => r.status === "leave").length;
    const total = present + absent + leave;
    const rate = total > 0 ? (present / total) * 100 : 0;

    return {
      studentId: s.id,
      agNumber: s.agNumber,
      name: s.name,
      tgmCode: tgmMap.get(s.tgmId)?.code ?? "",
      present,
      absent,
      leave,
      attendanceRate: Math.round(rate * 10) / 10,
    };
  });

  res.json(result);
});

router.get("/admin/reports/fines", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const queryParams = GetFineReportQueryParams.safeParse(req.query);
  const tgmId = queryParams.success ? queryParams.data.tgmId : undefined;

  const students = await db.select().from(studentsTable);
  const tgms = await db.select().from(tgmsTable);
  const tgmMap = new Map(tgms.map((t) => [t.id, t]));
  const roles = await db.select().from(rolesTable);
  const fineSettingsList = await db.select().from(fineSettingsTable);
  const fineMap = new Map(fineSettingsList.map((f) => [f.tgmId, f]));

  const filteredStudents = tgmId ? students.filter((s) => s.tgmId === tgmId) : students;

  const sessions = await db.select().from(attendanceSessionsTable);
  const records = await db.select().from(attendanceRecordsTable);

  const result = filteredStudents.map((s) => {
    const tgmSessions = sessions.filter((sess) => sess.tgmId === s.tgmId);
    const sessionIds = new Set(tgmSessions.map((sess) => sess.id));
    const studentRecords = records.filter((r) => r.studentId === s.id && sessionIds.has(r.sessionId));
    const absent = studentRecords.filter((r) => r.status === "absent").length;
    const isManagement = roles.some((r) => r.studentId === s.id && r.tgmId === s.tgmId);
    const settings = fineMap.get(s.tgmId);
    const finePerAbsence = settings?.finePerAbsence ?? 100;
    const multiplier = isManagement ? (settings?.managementMultiplier ?? 2) : 1;

    return {
      studentId: s.id,
      agNumber: s.agNumber,
      name: s.name,
      tgmCode: tgmMap.get(s.tgmId)?.code ?? "",
      totalAbsences: absent,
      fineAmount: absent * finePerAbsence * multiplier,
      isManagementRole: isManagement,
    };
  });

  res.json(result);
});

export default router;
