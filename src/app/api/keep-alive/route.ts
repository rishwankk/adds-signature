import { connection } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function GET() {
  await connection();

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

  if (
    !supabaseUrl ||
    !supabaseAnonKey ||
    supabaseUrl.includes("your-project-id") ||
    supabaseAnonKey.includes("your-anon-key")
  ) {
    return Response.json({
      ok: true,
      supabase: "not_configured",
      timestamp: new Date().toISOString(),
    });
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: {
        fetch: (url, init) => fetch(url, { ...init, cache: "no-store" }),
      },
    });

    const [{ error: settingsErr }, { error: catErr }] = await Promise.all([
      supabase.from("shop_settings").select("id").limit(1),
      supabase.from("categories").select("id").limit(1),
    ]);

    if (settingsErr && catErr) {
      return Response.json(
        {
          ok: false,
          supabase: "error",
          error: settingsErr.message,
          timestamp: new Date().toISOString(),
        },
        { status: 503 }
      );
    }

    return Response.json({
      ok: true,
      supabase: "active",
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    return Response.json(
      {
        ok: false,
        supabase: "error",
        error: err instanceof Error ? err.message : "Unknown error",
        timestamp: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
