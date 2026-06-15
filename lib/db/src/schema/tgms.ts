import { pgTable, text, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const tgmsTable = pgTable("tgms", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  professorId: integer("professor_id"),
  day: text("day", { enum: ["tuesday", "wednesday"] }).notNull(),
  time: text("time").notNull(),
  venue: text("venue").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow().$onUpdate(() => new Date()),
});

export const insertTgmSchema = createInsertSchema(tgmsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertTgm = z.infer<typeof insertTgmSchema>;
export type Tgm = typeof tgmsTable.$inferSelect;
