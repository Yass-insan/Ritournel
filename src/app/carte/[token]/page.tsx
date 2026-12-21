import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Pass } from "@/components/Pass";
import { loadCardByToken, qrSvg } from "@/lib/cards";
import { makeRotatingCode } from "@/lib/qr";
import { env } from "@/lib/env";
import { RotatingQr } from "./RotatingQr";
import { Remember } from "./Remember";

export const metadata: Metadata = { title: "Ma carte de fidélité", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function CardPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ nouvelle?: string }> }) {
  const { token } = await params;
  const isNew = !!(await searchParams).nouvelle;
  const card = await loadCardByToken(token);
  if (!card) notFound();
  const shop = card.shops;
  const { code, expiresAt } = makeRotatingCode(env.qrSecret, card.id);
  const first = card.customers.name.split(" ")[0];

  return (
    <main className="narrow stack" style={{ paddingTop: 24, paddingBottom: 60, gap: 18, justifyItems: "center" }}>
      <Remember token={token} />
      {isNew && <p className="okmsg" style={{ textAlign: "center" }}>Bienvenue {first} ! Votre carte est prête.{shop.welcome_gift ? ` Votre cadeau de bienvenue : ${shop.welcome_gift}.` : ""}</p>}
      <Pass shop={shop} card={card} holder={first}>
        {shop.suspended ? <div className="qrz"><p className="cid">Programme en pause.</p></div> : (
          <RotatingQr token={token} initialSvg={await qrSvg(code)} initialExpiresAt={expiresAt} label="Présentez ce code en caisse" />
        )}
      </Pass>
      <div className="card stack small" style={{ width: "100%", maxWidth: 380, gap: 8 }}>
        <b>Gardez votre carte à portée de main</b>
        <p className="mute">Sur iPhone : bouton Partager puis « Sur l&apos;écran d&apos;accueil ». Sur Android : menu ⋮ puis « Ajouter à l&apos;écran d&apos;accueil ».</p>
        <p className="mute">Ce lien est personnel : ne le partagez pas.</p>
      </div>
      <Link href="/mes-cartes" className="small mute">Toutes mes cartes</Link>
    </main>
  );
}
