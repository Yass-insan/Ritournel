import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { createAdminClient } from "@/lib/supabase/admin";
import { rememberedTokens } from "@/lib/cards";
import { LocalCards } from "./LocalCards";

export const metadata: Metadata = { title: "Mes cartes", robots: { index: false } };

export default async function MyCardsPage() {
  const tokens = await rememberedTokens();
  const { data } = tokens.length
    ? await createAdminClient().from("cards").select("public_token, shops(name)").in("public_token", tokens)
    : { data: [] as { public_token: string; shops: { name: string } }[] };
  const cards = (data ?? []) as unknown as { public_token: string; shops: { name: string } }[];
  return (
    <main className="narrow stack" style={{ paddingTop: 40, gap: 20 }}>
      <Logo />
      <h2>Mes cartes</h2>
      {cards.length ? (
        <div className="stack">
          {cards.map((c) => <Link key={c.public_token} href={`/carte/${c.public_token}`} className="card row between" style={{ textDecoration: "none" }}><b>{c.shops.name}</b><span className="acc">Ouvrir</span></Link>)}
        </div>
      ) : <LocalCards />}
      <p className="small mute">Pour obtenir une nouvelle carte, scannez le QR code affiché dans le commerce.</p>
    </main>
  );
}
