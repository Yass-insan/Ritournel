import { NextResponse } from "next/server";
import { getCurrentShop, getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { audit } from "@/lib/audit";

/** Droit d'accès et de portabilité (RGPD) : toutes les données d'un client, en JSON. */
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getUser();
  const cur = await getCurrentShop();
  if (!user || !cur) return NextResponse.json({ error: "non autorisé" }, { status: 401 });
  const { id } = await ctx.params;
  const supabase = await createClient();
  const { data: customer } = await supabase.from("customers").select("name, phone, email, birthday, note, consent_sms, consent_email, consent_at, created_at, cards(id, stamps, points, cashback_cents, sessions_left, visits, rewards_redeemed, total_spent_cents, last_visit_at, created_at)").eq("id", id).eq("shop_id", cur.shop.id).maybeSingle();
  if (!customer) return NextResponse.json({ error: "introuvable" }, { status: 404 });
  const card = (customer.cards as unknown as { id: string } | null);
  const { data: history } = card ? await supabase.from("transactions").select("type, source, amount_cents, delta, created_at").eq("card_id", card.id).order("created_at") : { data: [] };
  await audit({ shopId: cur.shop.id, userId: user.id, action: "customer.export", target: id });
  return new NextResponse(JSON.stringify({ commerce: cur.shop.name, exporte_le: new Date().toISOString(), client: customer, historique: history }, null, 2), {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="client-${id}.json"`, "Cache-Control": "no-store" },
  });
}
