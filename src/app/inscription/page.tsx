import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { PLAN_COMMERCE, price } from "@/lib/pricing";
import { SignUpForm } from "./SignUpForm";

export const metadata: Metadata = { title: "Créer mon compte" };

export default function SignUpPage() {
  return (
    <main className="narrow stack" style={{ paddingTop: 48, gap: 22 }}>
      <Logo />
      <div className="stack" style={{ gap: 8 }}>
        <h2>Votre carte de fidélité, en 2 minutes.</h2>
        <p className="mute">Premier mois offert, puis {price(PLAN_COMMERCE.yearlyPerMonth)} par mois à l&apos;année ou {price(PLAN_COMMERCE.monthly)} au mois. Sans engagement.</p>
      </div>
      <SignUpForm />
      <p className="small mute">Déjà inscrit ? <Link href="/connexion" className="acc">Se connecter</Link></p>
    </main>
  );
}
