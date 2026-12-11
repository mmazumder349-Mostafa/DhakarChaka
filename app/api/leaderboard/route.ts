import { NextResponse } from "next/server";

const endpoint = process.env.SUPABASE_URL?.replace(/\/$/, "");
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

export async function GET() {
  if (!endpoint || !key) {
    return NextResponse.json({ configured: false, leaderboard: [], message: "Leaderboard backend is not configured." });
  }

  try {
    const response = await fetch(
      `${endpoint}/rest/v1/leaderboard?select=driver_name,score,city&order=score.desc&limit=50`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` }, cache: "no-store" }
    );
    if (!response.ok) return NextResponse.json({ configured: true, leaderboard: [], error: "Leaderboard service unavailable." }, { status: 502 });
    return NextResponse.json({ configured: true, leaderboard: await response.json() });
  } catch {
    return NextResponse.json({ configured: true, leaderboard: [], error: "Could not reach leaderboard service." }, { status: 502 });
  }
}

export async function POST(request: Request) {
  if (!endpoint || !key) {
    return NextResponse.json({ error: "Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY on the server." }, { status: 503 });
  }

  let body: Record<string, unknown>;
  try {
    body = await request.json() as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const driver_name = typeof body.driver_name === "string" ? body.driver_name.trim().replace(/[<>]/g, "").slice(0, 22) : "";
  const score = Number(body.score);
  const city = typeof body.city === "string" ? body.city.trim().replace(/[<>]/g, "").slice(0, 40) : "";

  if (!driver_name || !Number.isSafeInteger(score) || score < 0 || score > 100000000 || !city) {
    return NextResponse.json({ error: "Invalid score submission." }, { status: 400 });
  }

  try {
    const response = await fetch(`${endpoint}/rest/v1/leaderboard`, {
      method: "POST",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Prefer: "return=minimal"
      },
      body: JSON.stringify({ driver_name, score, city })
    });
    if (!response.ok) return NextResponse.json({ error: "Could not save score." }, { status: 502 });
    return NextResponse.json({ saved: true });
  } catch {
    return NextResponse.json({ error: "Could not reach leaderboard service." }, { status: 502 });
  }
}