import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { Pass } from "@/components/Pass";
import { isShopActive } from "@/lib/types";
import { JoinForm } from "./JoinForm";

async function load(slug: string) {
  if (!/^[a-z0-9-]{3,48}$/.test(slug)) return null;
  const { data } = await createAdminClient()
    .from("shops")
    .select("id, name, address, logo_url, mechanic, goal, reward, welcome_gift, cashback_percent, color_bg, color_fg, color_accent, subscription_status, suspended")
    .eq("slug", slug)
    .maybeSingle();
  return data;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const shop = await load((await params).slug);
  return { title: shop ? `Carte de fidélité ${shop.name}` : "Carte introuvable", robots: { index: false } };
}

export default async function JoinPage({ params }: { params: Promise<{ slug: string }> }) {
  const shop = await load((await params).slug);
  if (!shop) notFound();
  const active = isShopActive(shop);
  return (
    <main className="narrow stack" style={{ paddingTop: 32, paddingBottom: 60, gap: 22 }}>
      <div style={{ display: "grid", justifyItems: "center" }}>
        <Pass shop={shop} card={{ stamps: 0, points: 0, cashback_cents: 0, sessions_left: shop.mechanic === "sub" ? shop.goal : 0 }} holder="Vous" />
      </div>
      <div className="stack" style={{ gap: 6, textAlign: "center" }}>
        <h2>Votre carte {shop.name}</h2>
        <p className="mute">{shop.reward}{shop.welcome_gift ? ` · Cadeau de bienvenue : ${shop.welcome_gift}` : ""}</p>
      </div>
      {active ? <JoinForm shopId={shop.id} /> : <p className="card mute">Ce programme de fidélité n&apos;est pas disponible pour le moment.</p>}
    </main>
  );
}
