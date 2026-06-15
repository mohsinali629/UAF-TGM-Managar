import { pgTable, serial, timestamp, integer, doublePrecision } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const fineSettingsTable = pgTable("fine_settings", {
  id: serial("id").primaryKey(),
  tgmId: integer("tgm_id").notNull().unique(),
  finePerAbsence: doublePrecision("fine_per_absence").notNull().default(100),
  managementMultiplier: doublePrecision("management_multiplier").notNull().default(2),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertFineSettingsSchema = createInsertSchema(fineSettingsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertFineSettings = z.infer<typeof insertFineSettingsSchema>;
export type FineSettings = typeof fineSettingsTable.$inferSelect;
