import { PasswordField } from "@/components/password-field";
import { SubmitButton } from "@/components/submit-button";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/config";
import { login } from "./actions";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const configured = Boolean(supabaseUrl && supabaseKey);

  return (
    <main className="login">
      <div className="login-card">
        <p className="brand">Folio</p>
        <h1>Welcome back</h1>
        <p>Sign in to see where your investments stand today.</p>
        {!configured ? <p className="form-error">Folio isn&apos;t connected to its database yet. Add the variables listed in .env.example.</p> : null}
        <form action={login}>
          <label>Email<input name="email" type="email" required autoComplete="email" autoCapitalize="none" /></label>
          <PasswordField />
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          <SubmitButton className="button" disabled={!configured} pendingLabel="Signing in">Sign in</SubmitButton>
        </form>
      </div>
      <svg className="login-line" viewBox="0 0 1000 400" preserveAspectRatio="none" aria-hidden="true">
        <clipPath id="login-above"><rect width="1000" height="200" /></clipPath>
        <clipPath id="login-below"><rect y="200" width="1000" height="200" /></clipPath>
        {["above", "below"].map((side) => <g key={side} clipPath={`url(#login-${side})`} className={side}>
          <path className="wash" d="M0 200 C70 150 130 120 210 140 S330 190 390 250 S500 350 570 300 S680 170 760 130 S900 110 1000 60 V200 H0 Z" />
          <path className="stroke" d="M0 200 C70 150 130 120 210 140 S330 190 390 250 S500 350 570 300 S680 170 760 130 S900 110 1000 60" pathLength={1} vectorEffect="non-scaling-stroke" />
        </g>)}
      </svg>
    </main>
  );
}
