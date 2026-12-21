import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { LoginForms } from "./LoginForms";

export const metadata: Metadata = { title: "Connexion" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ suite?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const next = sp.suite?.startsWith("/") && !sp.suite.startsWith("//") ? sp.suite : "/app";
  return (
    <main className="narrow stack" style={{ paddingTop: 48, gap: 22 }}>
      <Logo />
      <div className="stack" style={{ gap: 8 }}>
        <h2>Espace commerçant</h2>
        <p className="mute">Connectez-vous pour gérer votre carte, vos clients et votre abonnement.</p>
      </div>
      {sp.erreur && <p className="err">Le lien a expiré ou a déjà servi. Demandez-en un nouveau.</p>}
      <div className="card"><LoginForms next={next} /></div>
      <div className="card stack small" style={{ gap: 8 }}>
        <p><b>Employé ?</b> <Link href="/caisse" className="acc">Ouvrir la caisse</Link> sur la tablette du commerce avec votre code.</p>
        <p><b>Client ?</b> <Link href="/mes-cartes" className="acc">Retrouver mes cartes</Link> enregistrées sur ce téléphone.</p>
      </div>
      <p className="small mute">Pas encore de compte ? <Link href="/inscription" className="acc">Essayer 1 mois offert</Link></p>
    </main>
  );
}
