import { createClient, SupabaseClient } from "@supabase/supabase-js";

const SESSION_STORAGE_KEY = "briefready_x_session_id";
const AUTH_TOKEN_KEY = "briefready_x_auth_token";
const AUTH_USER_KEY = "briefready_x_auth_user";

export interface AuthUser {
  id: string;
  full_name: string;
  username?: string;
  email: string;
  email_verified: boolean;
  pending_email?: string;
  created_at?: string;
}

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

export function setAuthSession(token: string, user: AuthUser): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(AUTH_TOKEN_KEY, token);
  window.localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
  window.dispatchEvent(new Event("brx-auth-changed"));
}

export function getStoredAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(AUTH_TOKEN_KEY);
}

export function getStoredAuthUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(AUTH_USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(AUTH_TOKEN_KEY);
  window.localStorage.removeItem(AUTH_USER_KEY);
  window.dispatchEvent(new Event("brx-auth-changed"));
}

export function hasAuthenticatedSession(): boolean {
  return Boolean(getStoredAuthToken() && getStoredAuthUser());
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
  const nativeToken = getStoredAuthToken();
  if (nativeToken) {
    return { Authorization: `Bearer ${nativeToken}` };
  }
  const client = getSupabaseClient();
  if (!client) return {};
  const { data } = await client.auth.getSession();
  const token = data.session?.access_token;
  return token ? { Authorization: `Bearer ${token}` } : {};
}
