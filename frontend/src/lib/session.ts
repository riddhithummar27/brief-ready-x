import { createClient, SupabaseClient } from "@supabase/supabase-js";

const SESSION_STORAGE_KEY = "briefready_x_session_id";

export function getOrCreateSessionId(): string {
  if (typeof window === "undefined") return "ssr-anon-session";
  let existing = window.localStorage.getItem(SESSION_STORAGE_KEY);
  if (!existing || existing.length < 8) {
    const rand =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID().replace(/-/g, "")
        : Math.random().toString(36).slice(2) + Date.now().toString(36);
    existing = `brx_${rand.slice(0, 24)}`;
    window.localStorage.setItem(SESSION_STORAGE_KEY, existing);
  }
  return existing;
}

let _supabase: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (typeof window === "undefined") return null;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
  if (!url || !anon || url.includes("your-project") || anon.includes("your_")) {
    return null;
  }
  if (!_supabase) {
    _supabase = createClient(url, anon);
  }
  return _supabase;
}

export async function getAuthHeader(): Promise<Record<string, string>> {
  const client = getSupabaseClient();
  if (!client) return {};
  const { data } = await client.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}
