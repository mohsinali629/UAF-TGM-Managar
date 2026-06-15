import { Router, type IRouter } from "express";
import { db, usersTable, semestersTable, attendanceSessionsTable, attendanceRecordsTable, adminLogsTable, studentsTable, tgmsTable } from "@workspace/db";
import { eq, and, desc, sql } from "drizzle-orm";
import { requireRole, hashPassword, verifyPassword } from "../lib/auth";
import { EnrollNewSemesterBody, AdminResetPasswordBody, CreateAdminBody } from "@workspace/api-zod";
import { pushSemesterToTurso } from "../lib/turso";

const router: IRouter = Router();

async function logAction(adminId: number, adminName: string, action: string, entityType: string, entityId?: number, entityLabel?: string, metadata?: Record<string, unknown>) {
  await db.insert(adminLogsTable).values({ adminId, adminName, action, entityType: entityType as any, entityId, entityLabel, metadata });
}

// GET /admin/semesters
router.get("/admin/semesters", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const semesters = await db.select().from(semestersTable).orderBy(desc(semestersTable.startedAt));
  res.json(semesters);
});

// GET /admin/semesters/active
router.get("/admin/semesters/active", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const semesters = await db.select().from(semestersTable).where(eq(semestersTable.isActive, true));
  if (!semesters[0]) {
    res.status(404).json({ error: "No active semester" });
    return;
  }
  res.json(semesters[0]);
});

// POST /admin/control/enroll-semester
router.post("/admin/control/enroll-semester", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const parsed = EnrollNewSemesterBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { semesterName, adminPassword, confirmation } = parsed.data;

  // Validate confirmation phrase
  if (confirmation.trim() !== "I approve to enroll in next semester") {
    res.status(400).json({ error: 'Confirmation must be exactly: "I approve to enroll in next semester"' });
    return;
  }

  // Verify admin password
  const admins = await db.select().from(usersTable).where(eq(usersTable.id, auth.id));
  const admin = admins[0];
  if (!admin || !verifyPassword(adminPassword, admin.passwordHash)) {
    res.status(401).json({ error: "Invalid admin password" });
    return;
  }

  // Check semester name uniqueness
  const existing = await db.select().from(semestersTable).where(eq(semestersTable.name, semesterName));
  if (existing[0]) {
    res.status(409).json({ error: `Semester '${semesterName}' already exists` });
    return;
  }

  // Count current sessions (will be archived)
  const sessions = await db.select({ count: sql<number>`count(*)::int` }).from(attendanceSessionsTable).where(sql`semester_id IS NULL`);
  const sessionsCount = sessions[0]?.count ?? 0;

  // Find the current active semester so we can stamp its sessions
  const activeSemesters = await db.select().from(semestersTable).where(eq(semestersTable.isActive, true));
  const outgoingSemester = activeSemesters[0];

  // Deactivate current active semester
  await db.update(semestersTable).set({ isActive: false, endedAt: new Date() }).where(eq(semestersTable.isActive, true));

  // Create new active semester
  const [newSemester] = await db.insert(semestersTable).values({
    name: semesterName,
    isActive: true,
    startedAt: new Date(),
  }).returning();

  // Archive current sessions by stamping them with the outgoing semester ID (preserves history)
  if (outgoingSemester) {
    await db.update(attendanceSessionsTable)
      .set({ semesterId: outgoingSemester.id })
      .where(sql`semester_id IS NULL`);
  }

  const studentsCount = await db.select({ count: sql<number>`count(*)::int` }).from(studentsTable);

  // Push archived semester data to Turso for permanent off-site record
  let tursoPushResult: { sessionsPushed: number; recordsPushed: number; error?: string } = { sessionsPushed: 0, recordsPushed: 0 };
  if (outgoingSemester) {
    try {
      const archivedSessions = await db.select().from(attendanceSessionsTable)
        .where(eq(attendanceSessionsTable.semesterId, outgoingSemester.id));

      const tgms = await db.select().from(tgmsTable);
      const tgmMap = new Map(tgms.map((t): [number, string] => [t.id, t.code]));

      const allStudents = await db.select().from(studentsTable);
      type StudentRow = typeof allStudents[number];
      const studentMap = new Map(allStudents.map((s): [number, StudentRow] => [s.id, s]));

      const sessionIds = archivedSessions.map((s): number => s.id);
      const allArchivedRecords = await db.select().from(attendanceRecordsTable);
      const filteredRecords = allArchivedRecords.filter((r) => sessionIds.includes(r.sessionId));

      tursoPushResult = await pushSemesterToTurso(
        {
          pgSemesterId: outgoingSemester.id,
          name: outgoingSemester.name,
          startedAt: outgoingSemester.startedAt,
          endedAt: outgoingSemester.endedAt,
        },
        archivedSessions.map((s) => ({
          pgSessionId: s.id,
          pgSemesterId: outgoingSemester!.id,
          semesterName: outgoingSemester!.name,
          tgmId: s.tgmId,
          tgmCode: tgmMap.get(s.tgmId) ?? "unknown",
          sessionDate: s.sessionDate,
          status: s.status,
          photoUrl: s.photoUrl ?? null,
          latitude: s.latitude ?? null,
          longitude: s.longitude ?? null,
          submittedAt: s.submittedAt ?? null,
        })),
        filteredRecords.map((r) => {
          const session = archivedSessions.find((s) => s.id === r.sessionId);
          const student: StudentRow | undefined = studentMap.get(r.studentId);
          return {
            pgRecordId: r.id,
            pgSessionId: r.sessionId,
            pgSemesterId: outgoingSemester!.id,
            semesterName: outgoingSemester!.name,
            tgmCode: session ? (tgmMap.get(session.tgmId) ?? "unknown") : "unknown",
            studentId: r.studentId,
            agNumber: student?.agNumber ?? "unknown",
            studentName: student?.name ?? "unknown",
            degree: student?.degree ?? "",
            status: r.status,
          };
        })
      );
    } catch (e: any) {
      tursoPushResult = { sessionsPushed: 0, recordsPushed: 0, error: e.message };
    }
  }

  await logAction(auth.id, auth.name, `Enrolled new semester: ${semesterName}`, "semester", newSemester.id, semesterName, {
    sessionsArchived: sessionsCount,
    studentsReset: studentsCount[0]?.count ?? 0,
    tursoPushed: tursoPushResult.sessionsPushed,
    tursoError: tursoPushResult.error,
  });

  res.json({
    success: true,
    newSemester,
    studentsReset: studentsCount[0]?.count ?? 0,
    sessionsArchived: sessionsCount,
    tursoPushed: tursoPushResult.sessionsPushed,
    tursoRecordsPushed: tursoPushResult.recordsPushed,
    tursoError: tursoPushResult.error ?? null,
  });
});

// POST /admin/control/reset-password
router.post("/admin/control/reset-password", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const parsed = AdminResetPasswordBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { userId, newPassword } = parsed.data;

  const users = await db.select().from(usersTable).where(eq(usersTable.id, userId));
  const user = users[0];
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  await db.update(usersTable).set({
    passwordHash: hashPassword(newPassword),
    mustChangePassword: user.role !== "admin",
  }).where(eq(usersTable.id, userId));

  await logAction(auth.id, auth.name, `Reset password for ${user.name} (${user.role})`, "password", userId, user.name);

  res.json({ success: true });
});

// POST /admin/control/create-admin
router.post("/admin/control/create-admin", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const parsed = CreateAdminBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { name, email, password } = parsed.data;

  const existing = await db.select().from(usersTable).where(eq(usersTable.email, email));
  if (existing[0]) {
    res.status(409).json({ error: "Email already in use" });
    return;
  }

  const [newAdmin] = await db.insert(usersTable).values({
    name,
    email,
    passwordHash: hashPassword(password),
    role: "admin",
    mustChangePassword: false,
  }).returning();

  await logAction(auth.id, auth.name, `Created new admin: ${name} (${email})`, "admin", newAdmin.id, name);

  res.status(201).json({ success: true });
});

// GET /admin/history/:semesterId/tgms
router.get("/admin/history/:semesterId/tgms", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const semesterId = Number(req.params.semesterId);
  if (!semesterId) { res.status(400).json({ error: "Invalid semesterId" }); return; }

  // History: since we don't have per-semester session archiving yet,
  // for the active semester we return current data; for past semesters we return empty
  const semester = await db.select().from(semestersTable).where(eq(semestersTable.id, semesterId));
  if (!semester[0]) { res.status(404).json({ error: "Semester not found" }); return; }

  const tgms = await db.select().from(tgmsTable);
  const profs = await db.select().from(usersTable).where(eq(usersTable.role, "professor"));
  type ProfRow = typeof profs[number];
  const profMap = new Map(profs.map((p): [number, ProfRow] => [p.id, p]));
  const students = await db.select().from(studentsTable);

  // Active semester: sessions with semesterId IS NULL. Past semester: sessions stamped with that semesterId.
  const allSessions = semester[0].isActive
    ? await db.select().from(attendanceSessionsTable).where(sql`semester_id IS NULL`)
    : await db.select().from(attendanceSessionsTable).where(eq(attendanceSessionsTable.semesterId, semesterId));

  const sessionIds = new Set(allSessions.map((s): number => s.id));
  const allRecordsH1 = await db.select().from(attendanceRecordsTable);
  const records = allRecordsH1.filter((r) => sessionIds.has(r.sessionId));

  const result = tgms.map((t) => {
    const tgmSessions = allSessions.filter((s) => s.tgmId === t.id);
    const tgmSessionIds = new Set(tgmSessions.map((s): number => s.id));
    const tgmRecords = records.filter((r) => tgmSessionIds.has(r.sessionId));
    const present = tgmRecords.filter((r) => r.status === "present").length;
    const total = tgmRecords.length;
    const avgRate = total > 0 ? Math.round((present / total) * 1000) / 10 : 0;
    const studentCount = students.filter((s) => s.tgmId === t.id).length;

    return {
      tgmId: t.id,
      tgmCode: t.code,
      professorName: t.professorId ? (profMap.get(t.professorId)?.name ?? null) : null,
      totalSessions: tgmSessions.length,
      avgRate,
      studentCount,
    };
  });

  res.json(result);
});

// GET /admin/history/:semesterId/tgms/:tgmId
router.get("/admin/history/:semesterId/tgms/:tgmId", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const semesterId = Number(req.params.semesterId);
  const tgmId = Number(req.params.tgmId);

  const semester = await db.select().from(semestersTable).where(eq(semestersTable.id, semesterId));
  if (!semester[0]) { res.status(404).json({ error: "Semester not found" }); return; }

  const tgm = await db.select().from(tgmsTable).where(eq(tgmsTable.id, tgmId));
  if (!tgm[0]) { res.status(404).json({ error: "TGM not found" }); return; }

  const prof = tgm[0].professorId
    ? (await db.select().from(usersTable).where(eq(usersTable.id, tgm[0].professorId)))[0]
    : undefined;

  // Active semester: sessions with semesterId IS NULL. Past semester: sessions stamped with that semesterId.
  const sessions = semester[0].isActive
    ? await db.select().from(attendanceSessionsTable).where(and(eq(attendanceSessionsTable.tgmId, tgmId), sql`semester_id IS NULL`))
    : await db.select().from(attendanceSessionsTable).where(and(eq(attendanceSessionsTable.tgmId, tgmId), eq(attendanceSessionsTable.semesterId, semesterId)));

  const sessionIds = new Set(sessions.map((s): number => s.id));
  const allRecordsH2 = await db.select().from(attendanceRecordsTable);
  const tgmRecords = allRecordsH2.filter((r) => sessionIds.has(r.sessionId));
  const students = await db.select().from(studentsTable).where(eq(studentsTable.tgmId, tgmId));

  const studentData = students.map((s) => {
    const sr = tgmRecords.filter((r) => r.studentId === s.id);
    const present = sr.filter((r) => r.status === "present").length;
    const absent = sr.filter((r) => r.status === "absent").length;
    const leave = sr.filter((r) => r.status === "leave").length;
    const total = present + absent + leave;
    return {
      agNumber: s.agNumber,
      name: s.name,
      degree: s.degree,
      semester: s.semester,
      present,
      absent,
      leave,
      rate: total > 0 ? Math.round((present / total) * 1000) / 10 : 0,
    };
  });

  const present = tgmRecords.filter((r) => r.status === "present").length;
  const total = tgmRecords.length;
  const avgRate = total > 0 ? Math.round((present / total) * 1000) / 10 : 0;

  res.json({
    tgmId,
    tgmCode: tgm[0].code,
    semesterName: semester[0].name,
    professorName: prof?.name ?? null,
    totalSessions: sessions.length,
    avgRate,
    students: studentData,
  });
});

export default router;
