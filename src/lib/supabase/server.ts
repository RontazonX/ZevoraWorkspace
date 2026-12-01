import { createServerClient } from "@supabase/ssr";
import { createClient as createServiceClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";

function getSupabaseUrlServer(): string {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    ""
  ).trim();
}

function getSupabaseAnonKeyServer(): string {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    ""
  ).trim();
}

function getSupabaseServiceKeyServer(): string {
  const raw = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_SECRET_KEY ||
    ""
  ).trim();
  return raw === "sb_secret_..." ? "" : raw;
}

export function isSupabaseConfiguredServer(): boolean {
  return Boolean(getSupabaseUrlServer() && getSupabaseAnonKeyServer());
}

export async function createServerSupabaseClient() {
  const supabaseUrl = getSupabaseUrlServer();
  const supabaseAnonKey = getSupabaseAnonKeyServer();
  if (!supabaseUrl || !supabaseAnonKey) return null;

  const cookieStore = await cookies();

  return createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Diabaikan saat dipanggil dari Server Component read-only
        }
      },
    },
  });
}

export function createPortalAdminClient() {
  const supabaseUrl = getSupabaseUrlServer();
  const serviceKey = getSupabaseServiceKeyServer();
  if (!supabaseUrl || !serviceKey) {
    return null;
  }

  return createServiceClient(supabaseUrl, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
