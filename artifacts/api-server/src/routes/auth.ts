import { Router, type IRouter } from "express";
import { db, usersTable, studentsTable, tgmsTable } from "@workspace/db";
import { eq, or } from "drizzle-orm";
import { hashPassword, verifyPassword, generateToken, requireAuth } from "../lib/auth";
import {
  LoginBody,
  ValidateStudentIdentityBody,
  RegisterStudentBody,
  ChangePasswordBody,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.post("/auth/login", async (req, res): Promise<void> => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { identifier, password } = parsed.data;

  const users = await db
    .select()
    .from(usersTable)
    .where(eq(usersTable.email, identifier));

  let user = users[0];

  if (!user) {
    const studentRows = await db
      .select()
      .from(studentsTable)
      .where(eq(studentsTable.agNumber, identifier));
    const student = studentRows[0];
    if (student?.userId) {
      const userRows = await db
        .select()
        .from(usersTable)
        .where(eq(usersTable.id, student.userId));
      user = userRows[0];
    }
  }

  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: "Invalid credentials" });
    return;
  }

  const token = generateToken({ userId: user.id, role: user.role, tgmId: user.tgmId ?? null });
  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      mustChangePassword: user.mustChangePassword,
      tgmId: user.tgmId ?? null,
    },
  });
});

router.post("/auth/validate-student", async (req, res): Promise<void> => {
  const parsed = ValidateStudentIdentityBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { agNumber, tgmCode } = parsed.data;

  const tgms = await db.select().from(tgmsTable).where(eq(tgmsTable.code, tgmCode));
  if (!tgms[0]) {
    res.status(404).json({ error: "TGM not found" });
    return;
  }

  const students = await db
    .select()
    .from(studentsTable)
    .where(eq(studentsTable.agNumber, agNumber));
  const student = students[0];

  if (!student || student.tgmId !== tgms[0].id) {
    res.status(404).json({ error: "Student not found in this TGM" });
    return;
  }

  if (student.isRegistered) {
    res.status(400).json({ error: "Student already registered" });
    return;
  }

  res.json({
    studentId: student.id,
    name: student.name,
    degree: student.degree,
    semester: student.semester,
  });
});

router.post("/auth/register-student", async (req, res): Promise<void> => {
  const parsed = RegisterStudentBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { agNumber, tgmCode, email, phone, password } = parsed.data;

  const tgms = await db.select().from(tgmsTable).where(eq(tgmsTable.code, tgmCode));
  if (!tgms[0]) {
    res.status(400).json({ error: "TGM not found" });
    return;
  }

  const students = await db
    .select()
    .from(studentsTable)
    .where(eq(studentsTable.agNumber, agNumber));
  const student = students[0];

  if (!student || student.tgmId !== tgms[0].id) {
    res.status(400).json({ error: "Student not found in this TGM" });
    return;
  }

  if (student.isRegistered) {
    res.status(400).json({ error: "Already registered" });
    return;
  }

  const existingEmail = await db.select().from(usersTable).where(eq(usersTable.email, email));
  if (existingEmail[0]) {
    res.status(400).json({ error: "Email already in use" });
    return;
  }

  const [newUser] = await db
    .insert(usersTable)
    .values({
      name: student.name,
      email,
      passwordHash: hashPassword(password),
      role: "student",
      mustChangePassword: false,
      tgmId: student.tgmId,
    })
    .returning();

  await db
    .update(studentsTable)
    .set({ email, phone, userId: newUser.id, isRegistered: true })
    .where(eq(studentsTable.id, student.id));

  const token = generateToken({ userId: newUser.id, role: "student", tgmId: student.tgmId });
  res.status(201).json({
    token,
    user: {
      id: newUser.id,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role,
      mustChangePassword: newUser.mustChangePassword,
      tgmId: newUser.tgmId ?? null,
    },
  });
});

router.post("/auth/change-password", async (req, res): Promise<void> => {
  const auth = await requireAuth(req as any, res as any);
  if (!auth) return;

  const parsed = ChangePasswordBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const users = await db.select().from(usersTable).where(eq(usersTable.id, auth.userId));
  const user = users[0];
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  if (!verifyPassword(parsed.data.currentPassword, user.passwordHash)) {
    res.status(400).json({ error: "Current password is incorrect" });
    return;
  }

  await db
    .update(usersTable)
    .set({ passwordHash: hashPassword(parsed.data.newPassword), mustChangePassword: false })
    .where(eq(usersTable.id, auth.userId));

  res.json({ success: true });
});

router.get("/auth/me", async (req, res): Promise<void> => {
  const auth = await requireAuth(req as any, res as any);
  if (!auth) return;

  const users = await db.select().from(usersTable).where(eq(usersTable.id, auth.userId));
  const user = users[0];
  if (!user) {
    res.status(404).json({ error: "User not found" });
    return;
  }

  const token = (req.headers.authorization ?? "").slice(7);
  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      mustChangePassword: user.mustChangePassword,
      tgmId: user.tgmId ?? null,
    },
  });
});

export default router;
