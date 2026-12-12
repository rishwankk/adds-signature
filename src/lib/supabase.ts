import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
const supabaseAnonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();

export function isSupabaseConfigured(): boolean {
  return (
    /^https?:\/\//i.test(supabaseUrl) &&
    Boolean(supabaseAnonKey) &&
    !supabaseUrl.includes("your-project-id") &&
    !supabaseAnonKey.includes("your-anon-key")
  );
}

let client: SupabaseClient | null = null;

function fetchWithTimeout(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  if (typeof AbortController === "undefined") {
    return fetch(input, init);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  const mergedInit: RequestInit = {
    ...init,
    cache: "no-store",
    signal: init?.signal ?? controller.signal,
  };
  return fetch(input, mergedInit).finally(() => clearTimeout(timer));
}

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!client) {
    try {
      client = createClient(supabaseUrl, supabaseAnonKey, {
        global: {
          fetch: fetchWithTimeout,
        },
      });
    } catch {
      return null;
    }
  }
  return client;
}
