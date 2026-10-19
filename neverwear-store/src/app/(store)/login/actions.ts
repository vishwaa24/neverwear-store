"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { cancelLoginChallenge, finishLogin } from "@/lib/admin-auth";
import { createShopperAccount, logoutShopper, signIn } from "@/lib/shopper-auth";
import { safeReturnPath } from "@/lib/return-path";

function fail(message: string, mode = "login", step?: string, next?: string, reason?: string): never {
  const params = new URLSearchParams({ e: message });
  if (mode === "signup") params.set("mode", mode);
  if (step) params.set("step", step);
  if (next) params.set("next", safeReturnPath(next));
  if (reason === "checkout") params.set("reason", reason);
  redirect(`/login?${params.toString()}`);
}

const credentials = z.object({
  email: z.string().trim().email().max(120),
  password: z.string().min(1).max(128),
});

export async function signInAction(formData: FormData) {
  const next = safeReturnPath(String(formData.get("next") ?? ""));
  const reason = String(formData.get("reason") ?? "");
  const parsed = credentials.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) fail("Enter a valid email and password.", "login", undefined, next, reason);

  const result = await signIn(parsed.data.email, parsed.data.password);
  if (result.kind === "admin") redirect("/login?step=authenticator");
  if (result.kind === "shopper") redirect(next);
  fail(result.error, "login", undefined, next, reason);
}

export async function signUpAction(formData: FormData) {
  const next = safeReturnPath(String(formData.get("next") ?? ""));
  const reason = String(formData.get("reason") ?? "");
  const parsed = z.object({
    email: z.string().trim().email().max(120),
    name: z.string().trim().min(2).max(100),
    password: z.string().min(12).max(128),
    confirmation: z.string().min(1).max(128),
  }).safeParse({
    email: formData.get("email"),
    name: formData.get("name"),
    password: formData.get("password"),
    confirmation: formData.get("confirmation"),
  });
  if (!parsed.success) fail("Enter your name, a valid email, and a password of at least 12 characters.", "signup", undefined, next, reason);
  if (parsed.data.password !== parsed.data.confirmation) fail("The passwords do not match.", "signup", undefined, next, reason);

  const result = await createShopperAccount(parsed.data.email, parsed.data.name, parsed.data.password);
  if (!result.ok) fail(result.error, "signup", undefined, next, reason);
  redirect(next);
}

export async function authenticatorAction(formData: FormData) {
  const code = String(formData.get("code") ?? "").trim();
  if (!/^\d{6}$/.test(code)) fail("Enter the 6-digit authenticator code.", "login", "authenticator");
  const result = await finishLogin(code);
  if (!result.ok) fail(result.error, "login", "authenticator");
  redirect("/admin");
}

export async function cancelAuthenticatorAction() {
  await cancelLoginChallenge();
  redirect("/login");
}

export async function shopperLogoutAction() {
  await logoutShopper();
  redirect("/login");
}
