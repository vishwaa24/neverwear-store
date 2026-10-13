import { loginAction } from "../actions";

export default async function Login({ searchParams }: { searchParams: Promise<{ e?: string }> }) {
  const { e } = await searchParams;
  return (
    <div className="login card">
      <h1>Admin sign in</h1>
      {e && <p className="err" role="alert">{e}</p>}
      <form action={loginAction}>
        <label>Email<input name="email" type="email" required autoComplete="username" /></label>
        <label>Password<input name="password" type="password" required autoComplete="current-password" /></label>
        <label>Authenticator code (6 digits)<input name="code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required autoComplete="one-time-code" /></label>
        <button type="submit">Sign in</button>
      </form>
    </div>
  );
}
