import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

/** Compteur de visites anonyme du site vitrine : aucune donnée personnelle, aucun cookie. */
const PATHS = new Set(["/", "/inscription"]);
const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|vercel/i;

export async function POST(req: NextRequest) {
  const path = (await req.text()).trim().slice(0, 64);
  const ua = req.headers.get("user-agent") ?? "";
  if (PATHS.has(path) && ua && !BOT.test(ua)) {
    try { await createAdminClient().rpc("bump_site_view", { p_path: path }); } catch { /* le comptage ne doit jamais gêner la page */ }
  }
  return new NextResponse(null, { status: 204 });
}
