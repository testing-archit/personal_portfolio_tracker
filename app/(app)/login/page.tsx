import { Suspense } from "react";
import { FaceLogin } from "@/components/face-login";
import { Logo } from "@/components/logo";
import { Markets } from "@/components/markets";
import { PasswordField } from "@/components/password-field";
import { SubmitButton } from "@/components/submit-button";
import { APP_NAME } from "@/lib/brand";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/config";
import { login } from "./actions";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const { error, next } = await searchParams;
  const configured = Boolean(supabaseUrl && supabaseKey);

  return (
    <main className="login">
      <section className="login-form">
        <p className="brand big"><Logo full size={52} drop /></p>
        <div>
        <h1>Welcome back</h1>
        <p>Sign in to see your investments.</p>
        {!configured ? <p className="form-error">{APP_NAME} isn&apos;t connected to its database yet. Add the variables listed in .env.example.</p> : null}
        <form action={login}>
          {next ? <input type="hidden" name="next" value={next} /> : null}
          <label>Email<input name="email" type="email" required autoComplete="email" autoCapitalize="none" /></label>
          <PasswordField />
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          <SubmitButton className="button" disabled={!configured} pendingLabel="Signing in">Sign in</SubmitButton>
        </form>
        <FaceLogin next={next} />
        </div>
      </section>
      <Suspense fallback={<div className="markets" />}><Markets /></Suspense>
    </main>
  );
}
