import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { Prisma } from "@prisma/client";
import { db } from "./db";
import { hashPassword, sha256, verifyPassword } from "./crypto";
import { beginLogin } from "./admin-auth";
import { allow, clientIp } from "./rate-limit";
import { clearAdminSession, clearShopperSession } from "./session-auth";

const COOKIE = "nw_customer";
const SESSION_DAYS = 30;
const INVALID = "Invalid email or password.";
const DUMMY_HASH = "scrypt$32768$AAAAAAAAAAAAAAAAAAAAAA==$" + Buffer.alloc(64).toString("base64");

export async function signIn(email: string, password: string): Promise<
  { kind: "admin" } | { kind: "shopper" } | { kind: "error"; error: string }
> {
  const normalizedEmail = email.trim().toLowerCase();
  const ip = await clientIp();
  if (!(await allow(`sign-in:ip:${ip}`, 10, 900, true)) ||
      !(await allow(`sign-in:email:${normalizedEmail}`, 8, 900, true)))
    return { kind: "error", error: "Too many attempts. Try again in 15 minutes." };

  const [admin, account] = await Promise.all([
    db.adminUser.findUnique({ where: { email: normalizedEmail } }),
    db.shopperAccount.findUnique({ where: { email: normalizedEmail } }),
  ]);
  const [adminPasswordOk, shopperPasswordOk] = await Promise.all([
    verifyPassword(password, admin?.passwordHash ?? DUMMY_HASH),
    verifyPassword(password, account?.passwordHash ?? DUMMY_HASH),
  ]);
  if (admin) {
    if (!admin.active || !adminPasswordOk || !admin.totpSecret || (admin.lockedUntil && admin.lockedUntil > new Date()))
      return { kind: "error", error: INVALID };
    await beginLogin(admin.id);
    return { kind: "admin" };
  }
  if (!account || !shopperPasswordOk) return { kind: "error", error: INVALID };

  await clearAdminSession();
  await clearShopperSession();
  const token = randomBytes(32).toString("base64url");
  await db.shopperSession.create({
    data: { accountId: account.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + SESSION_DAYS * 86400_000) },
  });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 86400,
  });
  return { kind: "shopper" };
}

export async function createShopperAccount(email: string, name: string, password: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const ip = await clientIp();
  if (!(await allow(`shopper-signup:ip:${ip}`, 5, 3600, true)))
    return { ok: false as const, error: "Too many sign-up attempts. Try again later." };
  if (await db.adminUser.findUnique({ where: { email: normalizedEmail }, select: { id: true } }))
    return { ok: false as const, error: "Unable to create this account. Check the details or sign in." };
  if (await db.shopperAccount.findUnique({ where: { email: normalizedEmail }, select: { id: true } }))
    return { ok: false as const, error: "Unable to create this account. Check the details or sign in." };

  const account = await db.shopperAccount.create({
    data: { email: normalizedEmail, name: name.trim(), passwordHash: await hashPassword(password) },
  }).catch((error: unknown) => {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return null;
    throw error;
  });
  if (!account) return { ok: false as const, error: "Unable to create this account. Check the details or sign in." };
  await clearAdminSession();
  await clearShopperSession();
  const token = randomBytes(32).toString("base64url");
  await db.shopperSession.create({
    data: { accountId: account.id, tokenHash: sha256(token), expiresAt: new Date(Date.now() + SESSION_DAYS * 86400_000) },
  });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 86400,
  });
  return { ok: true as const };
}

export async function currentShopper() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const session = await db.shopperSession.findUnique({
    where: { tokenHash: sha256(token) },
    include: { account: true },
  });
  if (!session || session.expiresAt < new Date()) return null;
  return session.account;
}

export async function logoutShopper() {
  await clearShopperSession();
}
