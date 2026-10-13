import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { AdminRole } from "@prisma/client";
import { db } from "./db";
import { env } from "./env";
import { decrypt, sha256, verifyPassword } from "./crypto";
import { verifyTotp } from "./totp";
import { allow, clientIp } from "./rate-limit";

const COOKIE = "nw_admin";
const SESSION_HOURS = 8;
const GENERIC = "Invalid email, password or code.";

export type Perm = "products" | "homepage" | "orders" | "customers" | "audit" | "refunds";
const matrix: Record<AdminRole, Perm[]> = {
  OWNER: ["products", "homepage", "orders", "customers", "audit", "refunds"],
  STAFF: ["products", "homepage", "orders", "customers"],
  SUPPORT: ["orders", "customers"],
};
export const can = (role: AdminRole, perm: Perm) => matrix[role].includes(perm);

/** Password + authenticator code are BOTH required. Same generic error for every failure (no account enumeration). */
export async function login(email: string, password: string, code: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const ip = await clientIp();
  if (!(await allow(`admin-login:ip:${ip}`, 10, 900, true)) || !(await allow(`admin-login:email:${email.toLowerCase()}`, 8, 900, true)))
    return { ok: false, error: "Too many attempts. Try again in 15 minutes." };

  const admin = await db.adminUser.findUnique({ where: { email: email.trim().toLowerCase() } });
  // Always run the password hash, even for unknown emails, so timing doesn't reveal which emails exist.
  const dummy = "scrypt$32768$AAAAAAAAAAAAAAAAAAAAAA==$" + Buffer.alloc(64).toString("base64");
  const pwOk = await verifyPassword(password, admin?.passwordHash ?? dummy);
  if (!admin || !admin.active || !pwOk || !admin.totpSecret) return { ok: false, error: GENERIC };
  if (admin.lockedUntil && admin.lockedUntil > new Date()) return { ok: false, error: "Account temporarily locked. Try again later." };

  const totpOk = verifyTotp(decrypt(admin.totpSecret, env().ADMIN_ENC_KEY), code.trim());
  if (!totpOk) {
    const failed = admin.failedLogins + 1;
    await db.adminUser.update({ where: { id: admin.id }, data: { failedLogins: failed, lockedUntil: failed >= 5 ? new Date(Date.now() + 15 * 60_000) : null } });
    return { ok: false, error: GENERIC };
  }
  await db.adminUser.update({ where: { id: admin.id }, data: { failedLogins: 0, lockedUntil: null } });

  const token = randomBytes(32).toString("base64url");
  await db.adminSession.create({ data: { adminId: admin.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + SESSION_HOURS * 3600_000) } });
  (await cookies()).set(COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: SESSION_HOURS * 3600 });
  return { ok: true };
}

export async function logout() {
  const jar = await cookies();
  const t = jar.get(COOKIE)?.value;
  if (t) await db.adminSession.deleteMany({ where: { tokenHash: sha256(t) } });
  jar.delete(COOKIE);
}

export async function currentAdmin() {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  const s = await db.adminSession.findUnique({ where: { tokenHash: sha256(t) }, include: { admin: true } });
  if (!s || s.expiresAt < new Date() || !s.admin.active) return null;
  return s.admin;
}

/** Call at the top of EVERY admin page and server action. Redirects to login if there is no valid session or the role lacks permission. */
export async function requireAdmin(perm?: Perm) {
  const a = await currentAdmin();
  if (!a) redirect("/admin/login");
  if (perm && !can(a.role, perm)) redirect("/admin?denied=1");
  return a;
}

export async function audit(adminId: string, action: string, entity: string, entityId: string, diff?: unknown) {
  await db.auditLog.create({ data: { adminId, action, entity, entityId, diff: (diff ?? undefined) as never } });
}
