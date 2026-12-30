// Read when the server runs, so one public image works anywhere and holds no keys.
// The NEXT_PUBLIC_ names still work for local development, but are fixed at build time.
export const supabaseUrl = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
export const supabaseKey = process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
