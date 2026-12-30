"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function login(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  const wanted = String(formData.get("next") ?? "");
  const next = /^\/join\/[\w-]{20,60}$/.test(wanted) ? wanted : "/";
  if (error) redirect(`/login?${new URLSearchParams({ error: "That email or password is incorrect.", ...(next === "/" ? {} : { next }) })}`);
  redirect(next);
}
