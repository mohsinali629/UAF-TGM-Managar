import crypto from "crypto";
import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

export function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password + process.env.SESSION_SECRET).digest("hex");
}

export function verifyPassword(password: string, hash: string): boolean {
  return hashPassword(password) === hash;
}

export interface TokenPayload {
  userId: number;
  role: string;
  tgmId: number | null;
}

export function generateToken(payload: TokenPayload): string {
  const data = JSON.stringify({ ...payload, exp: Date.now() + 7 * 24 * 60 * 60 * 1000 });
  const sig = crypto
    .createHmac("sha256", process.env.SESSION_SECRET ?? "secret")
    .update(data)
    .digest("hex");
  return Buffer.from(JSON.stringify({ data, sig })).toString("base64url");
}

export function verifyToken(token: string): TokenPayload | null {
  try {
    const decoded = JSON.parse(Buffer.from(token, "base64url").toString("utf8"));
    const expectedSig = crypto
      .createHmac("sha256", process.env.SESSION_SECRET ?? "secret")
      .update(decoded.data)
      .digest("hex");
    if (decoded.sig !== expectedSig) return null;
    const payload = JSON.parse(decoded.data) as TokenPayload & { exp: number };
    if (Date.now() > payload.exp) return null;
    return { userId: payload.userId, role: payload.role, tgmId: payload.tgmId };
  } catch {
    return null;
  }
}

export interface AuthContext {
  id: number;
  userId: number;
  name: string;
  role: string;
  tgmId: number | null;
}

export async function requireAuth(
  req: { headers: { authorization?: string } },
  res: { status: (n: number) => { json: (b: object) => void } },
): Promise<AuthContext | null> {
  const auth = req.headers.authorization;
  if (!auth?.startsWith("Bearer ")) {
    res.status(401).json({ error: "Unauthorized" });
    return null;
  }
  const payload = verifyToken(auth.slice(7));
  if (!payload) {
    res.status(401).json({ error: "Invalid or expired token" });
    return null;
  }
  // Fetch user name for logging
  const users = await db.select({ id: usersTable.id, name: usersTable.name, role: usersTable.role, tgmId: usersTable.tgmId }).from(usersTable).where(eq(usersTable.id, payload.userId));
  if (!users[0]) {
    res.status(401).json({ error: "User not found" });
    return null;
  }
  return { id: users[0].id, userId: users[0].id, name: users[0].name, role: users[0].role, tgmId: users[0].tgmId ?? null };
}

export async function requireRole(
  req: { headers: { authorization?: string } },
  res: { status: (n: number) => { json: (b: object) => void } },
  allowedRoles: string[],
): Promise<AuthContext | null> {
  const auth = await requireAuth(req, res);
  if (!auth) return null;
  if (!allowedRoles.includes(auth.role)) {
    res.status(403).json({ error: "Forbidden" });
    return null;
  }
  return auth;
}
