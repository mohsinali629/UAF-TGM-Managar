import { Router, type IRouter } from "express";
import { db, tgmsTable, usersTable, attendanceSessionsTable, attendanceRecordsTable, studentsTable, rolesTable, semestersTable } from "@workspace/db";
import { eq, desc, sql } from "drizzle-orm";
import { requireRole } from "../lib/auth";
function msToWeek(ms: number): number {
  return Math.floor(ms / (7 * 24 * 60 * 60 * 1000));
}

const router: IRouter = Router();

// GET /admin/attendance/weekly
router.get("/admin/attendance/weekly", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const sessions = await db.select().from(attendanceSessionsTable).orderBy(attendanceSessionsTable.sessionDate);
  const records = await db.select().from(attendanceRecordsTable);

  if (sessions.length === 0) {
    res.json([]);
    return;
  }

  // Group sessions into weeks from the earliest session
  const firstDate = sessions[0].sessionDate;
  const weekMap = new Map<number, { present: number; absent: number; leave: number }>();

  for (const session of sessions) {
    const weekNum = msToWeek(session.sessionDate.getTime() - firstDate.getTime()) + 1;
    if (!weekMap.has(weekNum)) weekMap.set(weekNum, { present: 0, absent: 0, leave: 0 });
    const sessionRecords = records.filter((r) => r.sessionId === session.id);
    const stats = weekMap.get(weekNum)!;
    stats.present += sessionRecords.filter((r) => r.status === "present").length;
    stats.absent += sessionRecords.filter((r) => r.status === "absent").length;
    stats.leave += sessionRecords.filter((r) => r.status === "leave").length;
  }

  const result = Array.from(weekMap.entries())
    .sort(([a], [b]) => a - b)
    .map(([week, stats]) => {
      const total = stats.present + stats.absent + stats.leave;
      return {
        week,
        label: `Week ${week}`,
        rate: total > 0 ? Math.round((stats.present / total) * 1000) / 10 : 0,
        present: stats.present,
        absent: stats.absent,
        leave: stats.leave,
      };
    });

  res.json(result);
});

// GET /admin/attendance/analytics
router.get("/admin/attendance/analytics", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const tgms = await db.select().from(tgmsTable);
  const profs = await db.select().from(usersTable).where(eq(usersTable.role, "professor"));
  const profMap = new Map(profs.map((p) => [p.id, p]));
  const sessions = await db.select().from(attendanceSessionsTable);
  const records = await db.select().from(attendanceRecordsTable);

  const tgmStats = tgms.map((t) => {
    const tgmSessions = sessions.filter((s) => s.tgmId === t.id);
    const sessionIds = new Set(tgmSessions.map((s) => s.id));
    const tgmRecords = records.filter((r) => sessionIds.has(r.sessionId));
    const present = tgmRecords.filter((r) => r.status === "present").length;
    const total = tgmRecords.length;
    const rate = total > 0 ? Math.round((present / total) * 1000) / 10 : 0;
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
      attendanceRate: rate,
      status,
      totalSessions: tgmSessions.length,
      lastSession: lastSession?.sessionDate ?? null,
    };
  });

  const withData = tgmStats.filter((t) => t.totalSessions > 0);
  const sorted = [...withData].sort((a, b) => b.attendanceRate - a.attendanceRate);
  const highest = sorted[0] ?? null;
  const lowest = sorted[sorted.length - 1] ?? null;

  const allRecords = records;
  const present = allRecords.filter((r) => r.status === "present").length;
  const overallRate = allRecords.length > 0 ? Math.round((present / allRecords.length) * 1000) / 10 : 0;

  res.json({
    highest,
    lowest,
    totalSessions: sessions.length,
    overallRate,
    tgms: tgmStats,
  });
});

// GET /admin/attendance/analytics/:tgmId
router.get("/admin/attendance/analytics/:tgmId", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const tgmId = Number(req.params.tgmId);
  if (!tgmId) { res.status(400).json({ error: "Invalid tgmId" }); return; }

  const tgms = await db.select().from(tgmsTable).where(eq(tgmsTable.id, tgmId));
  const tgm = tgms[0];
  if (!tgm) { res.status(404).json({ error: "TGM not found" }); return; }

  const prof = tgm.professorId
    ? (await db.select().from(usersTable).where(eq(usersTable.id, tgm.professorId)))[0]
    : undefined;

  const sessions = await db.select().from(attendanceSessionsTable).where(eq(attendanceSessionsTable.tgmId, tgmId)).orderBy(attendanceSessionsTable.sessionDate);
  const records = await db.select().from(attendanceRecordsTable);
  const tgmRecords = records.filter((r) => sessions.some((s) => s.id === r.sessionId));
  const students = await db.select().from(studentsTable).where(eq(studentsTable.tgmId, tgmId));
  const roles = await db.select().from(rolesTable).where(eq(rolesTable.tgmId, tgmId));

  // Build role assignments with student info
  const studentMap = new Map(students.map((s) => [s.id, s]));
  const roleAssignments = roles.map((r) => {
    const s = studentMap.get(r.studentId);
    return {
      id: r.id,
      studentId: r.studentId,
      studentName: s?.name ?? "",
      agNumber: s?.agNumber ?? "",
      roleName: r.roleName,
      tgmId: r.tgmId,
      createdAt: r.createdAt,
    };
  });

  // Weekly breakdown
  const weeklyMap = new Map<number, { present: number; absent: number; leave: number; sessionNum: number }>();
  sessions.forEach((session, idx) => {
    const weekNum = idx + 1;
    const sr = records.filter((r) => r.sessionId === session.id);
    weeklyMap.set(weekNum, {
      sessionNum: weekNum,
      present: sr.filter((r) => r.status === "present").length,
      absent: sr.filter((r) => r.status === "absent").length,
      leave: sr.filter((r) => r.status === "leave").length,
    });
  });

  const weeklyData = Array.from(weeklyMap.entries()).map(([week, stats]) => {
    const total = stats.present + stats.absent + stats.leave;
    return {
      week,
      label: `Week ${week}`,
      rate: total > 0 ? Math.round((stats.present / total) * 1000) / 10 : 0,
      present: stats.present,
      absent: stats.absent,
      leave: stats.leave,
    };
  });

  // Best/worst week
  let bestWeek: number | null = null;
  let worstWeek: number | null = null;
  if (weeklyData.length > 0) {
    const sorted = [...weeklyData].sort((a, b) => b.rate - a.rate);
    bestWeek = sorted[0].week;
    worstWeek = sorted[sorted.length - 1].week;
  }

  // Per-student stats
  const sessionIds = new Set(sessions.map((s) => s.id));
  const studentData = students.map((s) => {
    const sr = tgmRecords.filter((r) => r.studentId === s.id && sessionIds.has(r.sessionId));
    const present = sr.filter((r) => r.status === "present").length;
    const absent = sr.filter((r) => r.status === "absent").length;
    const leave = sr.filter((r) => r.status === "leave").length;
    const total = present + absent + leave;
    return {
      studentId: s.id,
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

  const overallPresent = tgmRecords.filter((r) => r.status === "present").length;
  const overallTotal = tgmRecords.length;
  const avgRate = overallTotal > 0 ? Math.round((overallPresent / overallTotal) * 1000) / 10 : 0;

  res.json({
    tgmId,
    tgmCode: tgm.code,
    professorName: prof?.name ?? null,
    avgRate,
    totalSessions: sessions.length,
    bestWeek,
    worstWeek,
    weeklyData,
    studentData,
    roles: roleAssignments,
  });
});

export default router;
