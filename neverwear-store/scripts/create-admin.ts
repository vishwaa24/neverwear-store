// Usage: npm run admin:create -- you@example.com "Your Name" OWNER
// Prompts nothing; reads the password from ADMIN_PASSWORD so it never lands in shell history args.
import { PrismaClient } from "@prisma/client";
import { hashPassword, encrypt } from "../src/lib/crypto";
import { generateTotpSecret, otpauthUrl } from "../src/lib/totp";

async function main() {
  const [email, name, role = "OWNER"] = process.argv.slice(2);
  const password = process.env.ADMIN_PASSWORD ?? "";
  const key = process.env.ADMIN_ENC_KEY ?? "";
  if (!email || !name) throw new Error('Usage: ADMIN_PASSWORD=... npm run admin:create -- email "Name" [OWNER|STAFF|SUPPORT]');
  if (password.length < 12) throw new Error("ADMIN_PASSWORD must be at least 12 characters");
  if (!/^[0-9a-f]{64}$/i.test(key)) throw new Error("ADMIN_ENC_KEY must be 64 hex chars (openssl rand -hex 32)");
  const secret = generateTotpSecret();
  const db = new PrismaClient();
  await db.adminUser.upsert({
    where: { email: email.toLowerCase() },
    update: { name, role: role as never, passwordHash: await hashPassword(password), totpSecret: encrypt(secret, key), failedLogins: 0, lockedUntil: null },
    create: { email: email.toLowerCase(), name, role: role as never, passwordHash: await hashPassword(password), totpSecret: encrypt(secret, key) },
  });
  console.log(`\nAdmin ready: ${email} (${role})\n\nAdd this to Google Authenticator / Authy NOW (shown once):\n  Secret: ${secret}\n  URL:    ${otpauthUrl(secret, email)}\n`);
  await db.$disconnect();
}
main().catch((e) => { console.error(e.message); process.exit(1); });
