"use client";

import { useState, useSyncExternalStore } from "react";
import { Loader2, ScanFace } from "lucide-react";
import { finishFaceLogin, startFaceLogin } from "@/app/(app)/login/actions";
import { askPasskey } from "@/lib/passkey";

export const passkeysWork = () => typeof PublicKeyCredential !== "undefined";
const never = () => () => {};

export function FaceLogin({ next }: { next?: string }) {
  const works = useSyncExternalStore(never, passkeysWork, () => false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  if (!works) return null;
  async function signIn() {
    setBusy(true);
    setProblem(null);
    try {
      const ask = await startFaceLogin();
      if (!ask) throw new Error();
      if (await finishFaceLogin(ask.id, await askPasskey(ask.options))) return location.assign(next && /^\/join\/[\w-]+$/.test(next) ? next : "/");
      setProblem("That didn't match an account. Sign in with your password.");
    } catch (error) {
      setProblem(error instanceof Error && error.name === "NotAllowedError" ? "Cancelled. If you haven't set up Face ID yet, sign in with your password and turn it on in Settings." : "Face ID sign-in isn't answering. Use your password.");
    }
    setBusy(false);
  }
  return <><button type="button" className="quiet-button face" onClick={signIn} disabled={busy}>{busy ? <Loader2 size={18} className="spin" /> : <ScanFace size={18} />}Face ID or fingerprint</button>{problem ? <p className="form-error" role="alert">{problem}</p> : null}</>;
}
