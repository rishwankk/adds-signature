import { connection } from "next/server";

export async function GET() {
  await connection();

  let url = (
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    ""
  ).trim();

  // Safely derive https://<ref>.supabase.co if a Postgres URI was mistakenly set on server
  if (/^postgres(ql)?:\/\//i.test(url)) {
    const match = url.match(/postgres\.([a-z0-9]+)/i) || url.match(/@db\.([a-z0-9]+)\.supabase\.co/i);
    if (match?.[1]) {
      url = `https://${match[1]}.supabase.co`;
    } else {
      url = "";
    }
  }

  const anonKey = (
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    ""
  ).trim();

  const valid =
    /^https?:\/\//i.test(url) &&
    Boolean(anonKey) &&
    !url.includes("your-project-id") &&
    !anonKey.includes("your-anon-key");

  return Response.json(
    valid ? { configured: true, url, anonKey } : { configured: false, url: "", anonKey: "" },
    { headers: { "Cache-Control": "no-store" } }
  );
}
