import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { quickFetch } from "@/lib/supabase/quick";
import { supabaseKey, supabaseUrl } from "@/lib/supabase/config";

export async function createClient() {
  const cookieStore = await cookies();
  const url = supabaseUrl;
  const key = supabaseKey;

  if (!url || !key) throw new Error("Supabase environment variables are missing.");

  return createServerClient(url, key, {
    global: { fetch: quickFetch },
    auth: { experimental: { passkey: true } },
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // A Server Component cannot write cookies. proxy.ts refreshes them.
        }
      },
    },
  });
}
