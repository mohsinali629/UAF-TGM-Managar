import { Router, type IRouter } from "express";
import { db, studentsTable, tgmsTable, rolesTable, usersTable, adminLogsTable } from "@workspace/db";
import { eq, sql, and, isNull, inArray } from "drizzle-orm";
import { requireRole } from "../lib/auth";
import {
  AdminCreateStudentBody,
  AdminUpdateStudentBody,
  AdminUploadStudentsBody,
  AdminBulkSaveStudentsBody,
} from "@workspace/api-zod";
const router: IRouter = Router();

async function logAction(adminId: number, adminName: string, action: string, entityType: string, entityId?: number, entityLabel?: string, metadata?: Record<string, unknown>) {
  await db.insert(adminLogsTable).values({ adminId, adminName, action, entityType: entityType as any, entityId, entityLabel, metadata });
}

async function buildAdminStudent(s: any, tgmMap: Map<number, any>, rolesMap: Map<number, string>) {
  const tgm = tgmMap.get(s.tgmId);
  return {
    id: s.id,
    agNumber: s.agNumber,
    name: s.name,
    email: s.email ?? null,
    phone: s.phone ?? null,
    degree: s.degree,
    semester: s.semester,
    tgmId: s.tgmId,
    tgmCode: tgm?.code ?? "",
    role: rolesMap.get(s.id) ?? null,
    isRegistered: s.isRegistered,
    createdAt: s.createdAt,
  };
}

// GET /admin/students
router.get("/admin/students", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const students = await db.select().from(studentsTable);
  const tgms = await db.select().from(tgmsTable);
  const roles = await db.select().from(rolesTable);

  const tgmMap = new Map(tgms.map((t) => [t.id, t]));
  const rolesMap = new Map(roles.map((r) => [r.studentId, r.roleName]));

  const result = await Promise.all(students.map((s) => buildAdminStudent(s, tgmMap, rolesMap)));
  res.json(result);
});

// POST /admin/students
router.post("/admin/students", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const parsed = AdminCreateStudentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { agNumber, name, email, phone, degree, semester, tgmCode } = parsed.data;

  const tgms = await db.select().from(tgmsTable).where(eq(tgmsTable.code, tgmCode));
  const tgm = tgms[0];
  if (!tgm) {
    res.status(404).json({ error: `TGM with code '${tgmCode}' not found` });
    return;
  }

  const existing = await db.select().from(studentsTable).where(eq(studentsTable.agNumber, agNumber));
  if (existing[0]) {
    res.status(409).json({ error: `Student with AG number '${agNumber}' already exists` });
    return;
  }

  const [student] = await db.insert(studentsTable).values({ agNumber, name, email, phone, degree, semester, tgmId: tgm.id }).returning();

  await logAction(auth.id, auth.name, `Added student ${name} (${agNumber}) to TGM ${tgmCode}`, "student", student.id, name);

  const tgmMap = new Map([[tgm.id, tgm]]);
  const rolesMap = new Map<number, string>();
  res.status(201).json(await buildAdminStudent(student, tgmMap, rolesMap));
});

// POST /admin/students/upload — parse and validate only
router.post("/admin/students/upload", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const parsed = AdminUploadStudentsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const tgms = await db.select().from(tgmsTable);
  const tgmCodes = new Set(tgms.map((t) => t.code));

  const existingStudents = await db.select({ agNumber: studentsTable.agNumber }).from(studentsTable);
  const existingAgs = new Set(existingStudents.map((s) => s.agNumber));

  const rows = parsed.data.rows.map((row: any) => {
    const agNo = String(row.agNo ?? "").trim();
    const studentName = String(row.studentName ?? "").trim();
    const degree = String(row.degree ?? "").trim();
    const semester = Number(row.semester) || 0;
    const tgmCode = String(row.tgmCode ?? "").trim();

    if (!agNo) return { agNo, studentName, degree, semester, tgmCode, valid: false, error: "AG number is required" };
    if (!studentName) return { agNo, studentName, degree, semester, tgmCode, valid: false, error: "Student name is required" };
    if (!degree) return { agNo, studentName, degree, semester, tgmCode, valid: false, error: "Degree is required" };
    if (!semester || semester < 1 || semester > 12) return { agNo, studentName, degree, semester, tgmCode, valid: false, error: "Semester must be 1-12" };
    if (!tgmCode) return { agNo, studentName, degree, semester, tgmCode, valid: false, error: "TGM code is required" };
    if (!tgmCodes.has(tgmCode)) return { agNo, studentName, degree, semester, tgmCode, valid: false, error: `TGM code '${tgmCode}' not found` };
    if (existingAgs.has(agNo)) return { agNo, studentName, degree, semester, tgmCode, valid: false, error: `AG number '${agNo}' already exists` };
    return { agNo, studentName, degree, semester, tgmCode, valid: true, error: null };
  });

  res.json({ rows });
});

// POST /admin/students/bulk-save
router.post("/admin/students/bulk-save", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const parsed = AdminBulkSaveStudentsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const tgms = await db.select().from(tgmsTable);
  const tgmMap = new Map(tgms.map((t) => [t.code, t]));

  let created = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (const row of parsed.data.rows) {
    if (!row.valid) { skipped++; continue; }
    try {
      const tgm = tgmMap.get(row.tgmCode);
      if (!tgm) { errors.push(`TGM ${row.tgmCode} not found`); skipped++; continue; }
      const existing = await db.select().from(studentsTable).where(eq(studentsTable.agNumber, row.agNo));
      if (existing[0]) { skipped++; continue; }
      await db.insert(studentsTable).values({ agNumber: row.agNo, name: row.studentName, degree: row.degree, semester: row.semester, tgmId: tgm.id });
      created++;
    } catch (e) {
      errors.push(String(e));
      skipped++;
    }
  }

  if (created > 0) {
    await logAction(auth.id, auth.name, `Bulk enrolled ${created} students`, "student", undefined, undefined, { created, skipped });
  }

  res.json({ created, skipped, errors });
});

// GET /admin/students/:id
router.get("/admin/students/:id", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const id = Number(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }

  const students = await db.select().from(studentsTable).where(eq(studentsTable.id, id));
  const student = students[0];
  if (!student) { res.status(404).json({ error: "Student not found" }); return; }

  const tgms = await db.select().from(tgmsTable).where(eq(tgmsTable.id, student.tgmId));
  const roles = await db.select().from(rolesTable).where(and(eq(rolesTable.studentId, student.id), eq(rolesTable.tgmId, student.tgmId)));

  const tgmMap = new Map(tgms.map((t) => [t.id, t]));
  const rolesMap = new Map([[student.id, roles[0]?.roleName ?? ""]].filter(([, v]) => v) as [number, string][]);

  res.json(await buildAdminStudent(student, tgmMap, rolesMap));
});

// PATCH /admin/students/:id
router.patch("/admin/students/:id", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const id = Number(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }

  const parsed = AdminUpdateStudentBody.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.message }); return; }

  const updates: Record<string, unknown> = {};
  if (parsed.data.agNumber !== undefined) updates.agNumber = parsed.data.agNumber;
  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.email !== undefined) updates.email = parsed.data.email;
  if (parsed.data.phone !== undefined) updates.phone = parsed.data.phone;
  if (parsed.data.degree !== undefined) updates.degree = parsed.data.degree;
  if (parsed.data.semester !== undefined) updates.semester = parsed.data.semester;

  if (parsed.data.tgmCode) {
    const tgms = await db.select().from(tgmsTable).where(eq(tgmsTable.code, parsed.data.tgmCode));
    if (!tgms[0]) { res.status(404).json({ error: `TGM '${parsed.data.tgmCode}' not found` }); return; }
    updates.tgmId = tgms[0].id;
  }

  const [student] = await db.update(studentsTable).set(updates).where(eq(studentsTable.id, id)).returning();
  if (!student) { res.status(404).json({ error: "Student not found" }); return; }

  await logAction(auth.id, auth.name, `Updated student ${student.name} (${student.agNumber})`, "student", student.id, student.name);

  const tgms = await db.select().from(tgmsTable).where(eq(tgmsTable.id, student.tgmId));
  const roles = await db.select().from(rolesTable).where(and(eq(rolesTable.studentId, student.id), eq(rolesTable.tgmId, student.tgmId)));
  const tgmMap = new Map(tgms.map((t) => [t.id, t]));
  const rolesMap = new Map([[student.id, roles[0]?.roleName ?? ""]].filter(([, v]) => v) as [number, string][]);

  res.json(await buildAdminStudent(student, tgmMap, rolesMap));
});

// DELETE /admin/students/:id
router.delete("/admin/students/:id", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const id = Number(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }

  const students = await db.select().from(studentsTable).where(eq(studentsTable.id, id));
  const student = students[0];
  if (student) {
    await logAction(auth.id, auth.name, `Deleted student ${student.name} (${student.agNumber})`, "student", student.id, student.name);
  }

  await db.delete(studentsTable).where(eq(studentsTable.id, id));
  res.sendStatus(204);
});

export default router;
