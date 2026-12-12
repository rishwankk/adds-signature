import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let runtimeUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
let runtimeAnonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();

function isValidConfig(url: string, key: string): boolean {
  return (
    /^https?:\/\//i.test(url) &&
    Boolean(key) &&
    !url.includes("your-project-id") &&
    !key.includes("your-anon-key")
  );
}

export function isSupabaseConfigured(): boolean {
  return isValidConfig(runtimeUrl, runtimeAnonKey);
}

let client: SupabaseClient | null = null;
let runtimeInitPromise: Promise<SupabaseClient | null> | null = null;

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
  if (!isValidConfig(runtimeUrl, runtimeAnonKey)) return null;
  if (!client) {
    try {
      client = createClient(runtimeUrl, runtimeAnonKey, {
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

export async function ensureSupabaseClient(): Promise<SupabaseClient | null> {
  const existing = getSupabaseClient();
  if (existing) return existing;
  if (typeof window === "undefined") return null;

  if (!runtimeInitPromise) {
    runtimeInitPromise = (async () => {
      try {
        const res = await fetch("/api/supabase-config", { cache: "no-store" });
        if (!res.ok) return null;
        const json = (await res.json()) as {
          configured?: boolean;
          url?: string;
          anonKey?: string;
        };
        if (json.configured && json.url && json.anonKey && isValidConfig(json.url, json.anonKey)) {
          runtimeUrl = json.url.trim();
          runtimeAnonKey = json.anonKey.trim();
          return getSupabaseClient();
        }
      } catch {
        // Ignore runtime config fetch errors
      }
      return null;
    })();
  }

  return runtimeInitPromise;
}
