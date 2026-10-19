import { cookies } from "next/headers";
import { db } from "./db";
import { sha256 } from "./crypto";

export async function clearAdminSession() {
  const jar = await cookies();
  const token = jar.get("nw_admin")?.value;
  const challenge = jar.get("nw_admin_pending")?.value;
  if (token) await db.adminSession.deleteMany({ where: { tokenHash: sha256(token) } });
  if (challenge) await db.adminLoginChallenge.deleteMany({ where: { tokenHash: sha256(challenge) } });
  jar.delete("nw_admin");
  jar.delete("nw_admin_pending");
}

export async function clearShopperSession() {
  const jar = await cookies();
  const token = jar.get("nw_customer")?.value;
  if (token) await db.shopperSession.deleteMany({ where: { tokenHash: sha256(token) } });
  jar.delete("nw_customer");
}
