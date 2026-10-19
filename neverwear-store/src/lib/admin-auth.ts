import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { AdminRole } from "@prisma/client";
import { db } from "./db";
import { env } from "./env";
import { decrypt, sha256 } from "./crypto";
import { verifyTotp } from "./totp";
import { allow, clientIp } from "./rate-limit";
import { clearShopperSession } from "./session-auth";

const COOKIE = "nw_admin";
const PENDING_COOKIE = "nw_admin_pending";
const SESSION_HOURS = 8;
const CHALLENGE_MINUTES = 5;

export type Perm = "products" | "homepage" | "orders" | "customers" | "coupons" | "audit" | "refunds";
const matrix: Record<AdminRole, Perm[]> = {
  OWNER: ["products", "homepage", "orders", "customers", "coupons", "audit", "refunds"],
  STAFF: ["products", "homepage", "orders", "customers", "coupons"],
  SUPPORT: ["orders", "customers"],
};
export const can = (role: AdminRole, perm: Perm) => matrix[role].includes(perm);

/** Starts the short-lived second-factor step after the shared sign-in flow verifies the password. */
export async function beginLogin(adminId: string) {
  await clearShopperSession();
  const token = randomBytes(32).toString("base64url");
  await db.adminLoginChallenge.deleteMany({ where: { adminId } });
  await db.adminLoginChallenge.deleteMany({ where: { expiresAt: { lt: new Date() } } });
  await db.adminLoginChallenge.create({
    data: { adminId, tokenHash: sha256(token), expiresAt: new Date(Date.now() + CHALLENGE_MINUTES * 60_000) },
  });
  (await cookies()).set(PENDING_COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: CHALLENGE_MINUTES * 60,
  });
}

export async function pendingAdminChallenge() {
  const token = (await cookies()).get(PENDING_COOKIE)?.value;
  if (!token) return null;
  const challenge = await db.adminLoginChallenge.findUnique({
    where: { tokenHash: sha256(token) },
    include: { admin: true },
  });
  if (!challenge || challenge.expiresAt < new Date() || !challenge.admin.active) return null;
  return { id: challenge.admin.id, name: challenge.admin.name };
}

export async function finishLogin(code: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const ip = await clientIp();
  if (!(await allow(`admin-otp:ip:${ip}`, 10, 900, true)))
    return { ok: false, error: "Too many attempts. Try again in 15 minutes." };
  const challengeToken = (await cookies()).get(PENDING_COOKIE)?.value;
  if (!challengeToken) return { ok: false, error: "Your sign-in step expired. Enter your email and password again." };
  const challenge = await db.adminLoginChallenge.findUnique({
    where: { tokenHash: sha256(challengeToken) },
    include: { admin: true },
  });
  if (!challenge || challenge.expiresAt < new Date() || !challenge.admin.active || !challenge.admin.totpSecret)
    return { ok: false, error: "Your sign-in step expired. Enter your email and password again." };
  if (challenge.admin.lockedUntil && challenge.admin.lockedUntil > new Date())
    return { ok: false, error: "Account temporarily locked. Try again later." };

  const totpOk = verifyTotp(decrypt(challenge.admin.totpSecret, env().ADMIN_ENC_KEY), code.trim());
  if (!totpOk) {
    const failed = challenge.admin.failedLogins + 1;
    await db.adminUser.update({
      where: { id: challenge.admin.id },
      data: { failedLogins: failed, lockedUntil: failed >= 5 ? new Date(Date.now() + 15 * 60_000) : null },
    });
    return { ok: false, error: "Invalid authenticator code." };
  }
  const consumed = await db.adminLoginChallenge.deleteMany({
    where: { id: challenge.id, expiresAt: { gt: new Date() } },
  });
  if (!consumed.count) return { ok: false, error: "Your sign-in step expired. Enter your email and password again." };
  await db.adminUser.update({ where: { id: challenge.admin.id }, data: { failedLogins: 0, lockedUntil: null } });
  await clearShopperSession();
  const sessionToken = randomBytes(32).toString("base64url");
  await db.adminSession.create({
    data: { adminId: challenge.admin.id, tokenHash: sha256(sessionToken), expiresAt: new Date(Date.now() + SESSION_HOURS * 3600_000) },
  });
  const jar = await cookies();
  jar.delete(PENDING_COOKIE);
  jar.set(COOKIE, sessionToken, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: SESSION_HOURS * 3600,
  });
  return { ok: true };
}

export async function logout() {
  const jar = await cookies();
  const t = jar.get(COOKIE)?.value;
  const challenge = jar.get(PENDING_COOKIE)?.value;
  if (t) await db.adminSession.deleteMany({ where: { tokenHash: sha256(t) } });
  if (challenge) await db.adminLoginChallenge.deleteMany({ where: { tokenHash: sha256(challenge) } });
  jar.delete(COOKIE);
  jar.delete(PENDING_COOKIE);
}

export async function cancelLoginChallenge() {
  const jar = await cookies();
  const token = jar.get(PENDING_COOKIE)?.value;
  if (token) await db.adminLoginChallenge.deleteMany({ where: { tokenHash: sha256(token) } });
  jar.delete(PENDING_COOKIE);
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
  if (!a) redirect("/login");
  if (perm && !can(a.role, perm)) redirect("/admin?denied=1");
  return a;
}

export async function audit(adminId: string, action: string, entity: string, entityId: string, diff?: unknown) {
  await db.auditLog.create({ data: { adminId, action, entity, entityId, diff: (diff ?? undefined) as never } });
}
