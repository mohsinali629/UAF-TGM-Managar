import { Router, type IRouter } from "express";
import { db, notificationsTable, studentsTable, usersTable, rolesTable, tgmsTable, adminLogsTable } from "@workspace/db";
import { eq, sql, desc, inArray } from "drizzle-orm";
import { requireRole } from "../lib/auth";
import { SendAdminNotificationBody } from "@workspace/api-zod";

const router: IRouter = Router();

async function logAction(adminId: number, adminName: string, action: string, entityType: string, entityId?: number, entityLabel?: string) {
  await db.insert(adminLogsTable).values({ adminId, adminName, action, entityType: entityType as any, entityId, entityLabel });
}

// GET /admin/notifications
router.get("/admin/notifications", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  // Admin notifications are stored as tgmId = 0 (system-wide)
  const notifications = await db
    .select()
    .from(notificationsTable)
    .where(eq(notificationsTable.tgmId, 0))
    .orderBy(desc(notificationsTable.createdAt))
    .limit(100);

  // Count recipients from metadata stored in title prefix convention
  const result = notifications.map((n) => ({
    id: n.id,
    title: n.title,
    message: n.message,
    type: n.type,
    target: (n as any).target ?? "all",
    targetTgmId: null,
    targetRole: null,
    recipientCount: 0,
    createdAt: n.createdAt,
  }));

  res.json(result);
});

// POST /admin/notifications
router.post("/admin/notifications", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const parsed = SendAdminNotificationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { title, message, type, target, targetTgmId, targetRole } = parsed.data;

  // For admin broadcast notifications, use tgmId=0 as system indicator
  // Then fan out to individual TGM notifications based on target
  const tgms = await db.select().from(tgmsTable);
  let recipientCount = 0;
  const insertedIds: number[] = [];

  if (target === "all" || target === "students") {
    for (const tgm of tgms) {
      const [n] = await db.insert(notificationsTable).values({ tgmId: tgm.id, title, message, type: type as any }).returning();
      insertedIds.push(n.id);
    }
    const [cnt] = await db.select({ count: sql<number>`count(*)::int` }).from(studentsTable);
    recipientCount = cnt?.count ?? 0;
  } else if (target === "professors") {
    // Notification goes to tgmId=0 (system), professors see it on their dashboard
    const [n] = await db.insert(notificationsTable).values({ tgmId: 0, title, message, type: type as any }).returning();
    insertedIds.push(n.id);
    const [cnt] = await db.select({ count: sql<number>`count(*)::int` }).from(usersTable).where(eq(usersTable.role, "professor"));
    recipientCount = cnt?.count ?? 0;
  } else if (target === "presidents" || target === "role") {
    const roleName = target === "presidents" ? "president" : (targetRole ?? "president");
    const roles = await db.select().from(rolesTable).where(eq(rolesTable.roleName, roleName as any));
    const tgmIds = [...new Set(roles.map((r) => r.tgmId))];
    for (const tgmId of tgmIds) {
      const [n] = await db.insert(notificationsTable).values({ tgmId, title, message, type: type as any }).returning();
      insertedIds.push(n.id);
    }
    recipientCount = roles.length;
  } else if (target === "tgm" && targetTgmId) {
    const [n] = await db.insert(notificationsTable).values({ tgmId: targetTgmId, title, message, type: type as any }).returning();
    insertedIds.push(n.id);
    const [cnt] = await db.select({ count: sql<number>`count(*)::int` }).from(studentsTable).where(eq(studentsTable.tgmId, targetTgmId));
    recipientCount = cnt?.count ?? 0;
  }

  await logAction(auth.id, auth.name, `Sent notification "${title}" to ${target}`, "notification", insertedIds[0], title);

  res.status(201).json({
    id: insertedIds[0] ?? 0,
    title,
    message,
    type,
    target,
    targetTgmId: targetTgmId ?? null,
    targetRole: targetRole ?? null,
    recipientCount,
    createdAt: new Date(),
  });
});

// DELETE /admin/notifications/:id
router.delete("/admin/notifications/:id", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const id = Number(req.params.id);
  if (!id) { res.status(400).json({ error: "Invalid id" }); return; }

  const notifs = await db.select().from(notificationsTable).where(eq(notificationsTable.id, id));
  if (notifs[0]) {
    await logAction(auth.id, auth.name, `Deleted notification "${notifs[0].title}"`, "notification", id, notifs[0].title);
  }

  await db.delete(notificationsTable).where(eq(notificationsTable.id, id));
  res.sendStatus(204);
});

export default router;
