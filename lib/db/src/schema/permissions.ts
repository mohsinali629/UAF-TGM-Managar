import { pgTable, text, serial, timestamp, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const permissionsTable = pgTable("permissions", {
  id: serial("id").primaryKey(),
  tgmId: integer("tgm_id").notNull(),
  roleName: text("role_name").notNull(),
  canMarkAttendance: boolean("can_mark_attendance").notNull().default(false),
  canSendNotifications: boolean("can_send_notifications").notNull().default(false),
  canAssignTasks: boolean("can_assign_tasks").notNull().default(false),
  canManageLeave: boolean("can_manage_leave").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertPermissionSchema = createInsertSchema(permissionsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertPermission = z.infer<typeof insertPermissionSchema>;
export type Permission = typeof permissionsTable.$inferSelect;
