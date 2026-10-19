import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { currentAdmin, pendingAdminChallenge } from "@/lib/admin-auth";
import { currentShopper } from "@/lib/shopper-auth";
import { safeReturnPath } from "@/lib/return-path";
import { authenticatorAction, cancelAuthenticatorAction, shopperLogoutAction, signInAction, signUpAction } from "./actions";

export const metadata: Metadata = { title: "Sign in | NEVER WEAR", robots: { index: false, follow: false } };

export default async function Login({ searchParams }: { searchParams: Promise<{ e?: string; mode?: string; step?: string; next?: string; reason?: string }> }) {
  const { e, mode, step, next: rawNext, reason } = await searchParams;
  const next = safeReturnPath(rawNext);
  if (await currentAdmin()) redirect("/admin");
  const shopper = await currentShopper();
  if (shopper && next !== "/") redirect(next);
  if (shopper) {
    return (
      <section className="upage paper">
        <div className="uhead"><span className="eyebrow">Your NEVER WEAR account</span><h1>YOU&apos;RE IN</h1></div>
        <p>Signed in as {shopper.name} ({shopper.email}).</p>
        <div style={{ display: "flex", gap: 20, marginTop: 24 }}>
          <Link className="btn btn-main" href="/">Continue shopping</Link>
          <form action={shopperLogoutAction}><button className="btn" type="submit">Sign out</button></form>
        </div>
      </section>
    );
  }

  const challenge = await pendingAdminChallenge();
  const authenticatorStep = step === "authenticator" && Boolean(challenge);
  const signingUp = mode === "signup";
  return (
    <section className="account">
      <div className="avis">
        <div className="atext"><span>NEVER WEAR</span><h1>MADE FOR<br />THE UNFILTERED.</h1></div>
      </div>
      <div className="aform">
        {authenticatorStep ? (
          <>
            <span className="eyebrow">Administrator verification</span>
            <h2>ONE MORE<br />STEP.</h2>
            <p className="alead">Enter the 6-digit code from your authenticator app to continue to admin.</p>
            {e && <p className="ferr" role="alert">{e}</p>}
            <form action={authenticatorAction}>
              <label>AUTHENTICATOR CODE<input name="code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required autoComplete="one-time-code" /></label>
              <button className="asub" type="submit">VERIFY &amp; OPEN ADMIN</button>
            </form>
            <form action={cancelAuthenticatorAction} style={{ marginTop: 20 }}>
              <button className="asub" type="submit">BACK TO SIGN IN</button>
            </form>
          </>
        ) : signingUp ? (
          <>
            <span className="eyebrow">Join NEVER WEAR</span>
            <h2>CREATE<br />ACCOUNT.</h2>
            <p className="alead">Create an account to place your order and continue shopping.</p>
            {reason === "checkout" && <p className="ferr" role="status">Sign in or create your free customer account to continue to checkout.</p>}
            {e && <p className="ferr" role="alert">{e}</p>}
            <form action={signUpAction}>
              <input type="hidden" name="next" value={next} />
              <input type="hidden" name="reason" value={reason ?? ""} />
              <label>NAME<input name="name" required minLength={2} maxLength={100} autoComplete="name" /></label>
              <label>EMAIL<input name="email" type="email" required maxLength={120} autoComplete="email" /></label>
              <label>PASSWORD (12 CHARACTERS MINIMUM)<input name="password" type="password" required minLength={12} maxLength={128} autoComplete="new-password" /></label>
              <label>CONFIRM PASSWORD<input name="confirmation" type="password" required maxLength={128} autoComplete="new-password" /></label>
              <button className="asub" type="submit">CREATE ACCOUNT</button>
            </form>
            <div className="aswitch"><span>Already have an account?</span><Link href={`/login${next !== "/" ? `?next=${encodeURIComponent(next)}` : ""}${reason === "checkout" ? `${next !== "/" ? "&" : "?"}reason=checkout` : ""}`}>Sign in</Link></div>
          </>
        ) : (
          <>
            <span className="eyebrow">Welcome back</span>
            <h2>SIGN<br />IN.</h2>
            <p className="alead">Sign in to place your order and continue shopping.</p>
            {reason === "checkout" && <p className="ferr" role="status">Sign in or create your free customer account to continue to checkout.</p>}
            {e && <p className="ferr" role="alert">{e}</p>}
            <form action={signInAction}>
              <input type="hidden" name="next" value={next} />
              <input type="hidden" name="reason" value={reason ?? ""} />
              <label>EMAIL<input name="email" type="email" required maxLength={120} autoComplete="username" /></label>
              <label>PASSWORD<input name="password" type="password" required maxLength={128} autoComplete="current-password" /></label>
              <button className="asub" type="submit">SIGN IN</button>
            </form>
            <div className="aswitch"><span>New to NEVER WEAR?</span><Link href={`/login?mode=signup${next !== "/" ? `&next=${encodeURIComponent(next)}` : ""}${reason === "checkout" ? "&reason=checkout" : ""}`}>Create your customer account</Link></div>
          </>
        )}
      </div>
    </section>
  );
}
