import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isCardToken, qrSvg } from "@/lib/cards";
import { makeRotatingCode } from "@/lib/qr";
import { env } from "@/lib/env";

/** QR code tournant de la carte : signé par le serveur, valable environ une minute. */
export async function GET(_: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  if (!isCardToken(token)) return NextResponse.json({ error: "introuvable" }, { status: 404 });
  const db = createAdminClient();
  const { data: ok, error } = await db.rpc("hit_rate_limit", { p_key: `qr:${token}`, p_max: 30, p_window_seconds: 60 });
  if (error) return NextResponse.json({ error: "service indisponible" }, { status: 503 });
  if (!ok) return NextResponse.json({ error: "trop de requêtes" }, { status: 429 });
  const { data: card } = await db.from("cards").select("id").eq("public_token", token).maybeSingle();
  if (!card) return NextResponse.json({ error: "introuvable" }, { status: 404 });
  const { code, expiresAt } = makeRotatingCode(env.qrSecret, card.id);
  return NextResponse.json({ svg: await qrSvg(code), expiresAt, serverNow: Date.now() }, { headers: { "Cache-Control": "no-store" } });
}
