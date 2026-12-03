import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

// True only when both env vars are present. The app still works without
// Supabase (localStorage fallback in page.tsx) so the preview never breaks.
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl as string, supabaseAnonKey as string)
  : null;

// Google sign-in (Supabase Auth, OAuth). No password — Nicole signs in
// with her Gmail (nicoleanca06@gmail.com). redirectTo is the site
// itself, so it works on https://ease2026.vercel.app and on
// localhost in dev — both URLs must be added as redirect URLs in
// Supabase Dashboard → Authentication → URL Configuration (see README).
// The Google provider itself must be enabled in Supabase Dashboard →
// Authentication → Providers → Google first, or this returns an error.
export async function signInWithGoogle() {
  if (!supabase) return { error: new Error("Supabase isn't connected yet.") };
  return supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: typeof window !== "undefined" ? window.location.origin : undefined,
    },
  });
}

export async function signOut() {
  if (!supabase) return { error: null };
  return supabase.auth.signOut();
}
