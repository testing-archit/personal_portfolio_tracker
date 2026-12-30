"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/** The language belongs to the person, so it follows them to a new phone and doesn't stay for the next one. */
async function rememberLanguage(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data } = await supabase.from("settings").select("data").maybeSingle();
  (await cookies()).set("folio-language", (data?.data as { language?: string } | undefined)?.language === "hi" ? "hi" : "en", { maxAge: 31_536_000, path: "/", sameSite: "lax", secure: process.env.NODE_ENV === "production", httpOnly: true });
}

export async function login(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  const wanted = String(formData.get("next") ?? "");
  const next = /^\/join\/[\w-]{20,60}$/.test(wanted) ? wanted : "/";
  if (error) redirect(`/login?${new URLSearchParams({ error: "That email or password is incorrect.", ...(next === "/" ? {} : { next }) })}`);
  await rememberLanguage(supabase);
  redirect(next);
}

/** Face ID sign-in: the server asks, the device answers, and a right answer starts the session. */
export async function startFaceLogin(): Promise<{ id: string; options: unknown } | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.passkey.startAuthentication();
  if (error) console.error("startFaceLogin:", error.message);
  return data ? { id: data.challenge_id, options: data.options } : null;
}

export async function finishFaceLogin(id: string, credential: unknown): Promise<boolean> {
  const supabase = await createClient();
  const { error } = await supabase.auth.passkey.verifyAuthentication({ challengeId: id, credential: credential as never });
  if (error) console.error("finishFaceLogin:", error.message);
  else await rememberLanguage(supabase);
  return !error;
}
