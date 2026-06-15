import "dotenv/config";
import { db, usersTable, tgmsTable, studentsTable, fineSettingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import crypto from "crypto";

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + (process.env.SESSION_SECRET ?? "")).digest("hex");
}

async function seed() {
  console.log("Seeding database...");

  // Create admin user
  const existingAdmin = await db.select().from(usersTable).where(eq(usersTable.email, "admin@tgm.edu"));
  if (!existingAdmin[0]) {
    await db.insert(usersTable).values({
      name: "System Administrator",
      email: "admin@tgm.edu",
      passwordHash: hashPassword("Admin@123"),
      role: "admin",
      mustChangePassword: false,
    });
    console.log("Created admin: admin@tgm.edu / Admin@123");
  } else {
    console.log("Admin already exists");
  }

  // Create sample TGMs
  const tgmData = [
    { code: "TGM-001", day: "tuesday" as const, time: "08:00", venue: "Block A Room 101" },
    { code: "TGM-002", day: "tuesday" as const, time: "10:00", venue: "Block B Room 201" },
    { code: "TGM-003", day: "wednesday" as const, time: "14:00", venue: "Block C Room 301" },
  ];

  const createdTgms: typeof tgmsTable.$inferSelect[] = [];
  for (const tgm of tgmData) {
    const existing = await db.select().from(tgmsTable).where(eq(tgmsTable.code, tgm.code));
    if (!existing[0]) {
      const [created] = await db.insert(tgmsTable).values(tgm).returning();
      createdTgms.push(created);
      console.log(`Created TGM: ${tgm.code}`);
    } else {
      createdTgms.push(existing[0]);
      console.log(`TGM already exists: ${tgm.code}`);
    }
  }

  // Create fine settings for TGMs
  for (const tgm of createdTgms) {
    const existing = await db.select().from(fineSettingsTable).where(eq(fineSettingsTable.tgmId, tgm.id));
    if (!existing[0]) {
      await db.insert(fineSettingsTable).values({ tgmId: tgm.id, finePerAbsence: 100, managementMultiplier: 2 });
    }
  }

  // Create sample professors
  const professorData = [
    { name: "Dr. Ahmad Zaidi", email: "ahmad.zaidi@university.edu", tgmIndex: 0 },
    { name: "Dr. Siti Rahimah", email: "siti.rahimah@university.edu", tgmIndex: 1 },
    { name: "Prof. Lee Kah Meng", email: "lee.kahmeng@university.edu", tgmIndex: 2 },
  ];

  for (const prof of professorData) {
    const existing = await db.select().from(usersTable).where(eq(usersTable.email, prof.email));
    if (!existing[0]) {
      const tgm = createdTgms[prof.tgmIndex];
      const [user] = await db.insert(usersTable).values({
        name: prof.name,
        email: prof.email,
        passwordHash: hashPassword("Prof@123"),
        role: "professor",
        mustChangePassword: true,
        tgmId: tgm?.id ?? null,
      }).returning();

      if (tgm) {
        await db.update(tgmsTable).set({ professorId: user.id }).where(eq(tgmsTable.id, tgm.id));
      }
      console.log(`Created professor: ${prof.email} / Prof@123`);
    } else {
      console.log(`Professor already exists: ${prof.email}`);
    }
  }

  // Create sample students
  for (let i = 0; i < createdTgms.length; i++) {
    const tgm = createdTgms[i];
    for (let j = 1; j <= 5; j++) {
      const agNumber = `AG${String(i * 10 + j).padStart(5, "0")}`;
      const existing = await db.select().from(studentsTable).where(eq(studentsTable.agNumber, agNumber));
      if (!existing[0]) {
        await db.insert(studentsTable).values({
          agNumber,
          name: `Student ${agNumber}`,
          degree: "Bachelor of Computer Science",
          semester: ((j % 8) + 1),
          tgmId: tgm.id,
          isRegistered: false,
        });
        console.log(`Created student: ${agNumber} in ${tgm.code}`);
      }
    }
  }

  console.log("\nSeed complete!");
  console.log("Admin login: admin@tgm.edu / Admin@123");
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed error:", err);
  process.exit(1);
});
