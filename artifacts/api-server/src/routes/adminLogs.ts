import { Router, type IRouter } from "express";
import { db, adminLogsTable } from "@workspace/db";
import { desc, sql, not, inArray } from "drizzle-orm";
import { requireRole } from "../lib/auth";

const router: IRouter = Router();

// GET /admin/logs
router.get("/admin/logs", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  const limit = Math.min(Number(req.query.limit) || 50, 200);

  const logs = await db
    .select()
    .from(adminLogsTable)
    .orderBy(desc(adminLogsTable.createdAt))
    .limit(limit);

  res.json(logs);
});

// DELETE /admin/logs — clear all except latest 30
router.delete("/admin/logs", async (req, res): Promise<void> => {
  const auth = await requireRole(req as any, res as any, ["admin"]);
  if (!auth) return;

  // Get the IDs of the latest 30 logs to keep
  const keep = await db
    .select({ id: adminLogsTable.id })
    .from(adminLogsTable)
    .orderBy(desc(adminLogsTable.createdAt))
    .limit(30);

  const keepIds = keep.map((r) => r.id);

  if (keepIds.length > 0) {
    await db.delete(adminLogsTable).where(not(inArray(adminLogsTable.id, keepIds)));
  } else {
    await db.delete(adminLogsTable);
  }

  // Log the clearing action itself
  await db.insert(adminLogsTable).values({
    adminId: auth.id,
    adminName: auth.name,
    action: "Cleared activity logs (kept latest 30)",
    entityType: "logs",
  });

  res.json({ success: true });
});

export default router;
