import Link from "next/link";
import { Logo } from "@/components/Logo";
import { PLAN_COMMERCE, price, yearlySavingPercent } from "@/lib/pricing";

export default function Home() {
  return (
    <>
      <header className="wrap top">
        <Logo />
        <nav className="row">
          <Link href="/connexion" className="btn">Se connecter</Link>
          <Link href="/inscription" className="btn primary">Essayer 1 mois offert</Link>
        </nav>
      </header>
      <main>
        <section className="wrap hero">
          <span className="tag">Carte de fidélité digitale</span>
          <h1 style={{ marginTop: 18 }}>Le refrain qui fait <span className="acc">revenir</span> vos clients.</h1>
          <p className="lead">
            Une carte dans le téléphone de vos clients, un QR code anti-fraude en caisse, et un tableau de bord qui vous montre qui revient et qui s&apos;éloigne.
          </p>
          <div className="row" style={{ justifyContent: "center" }}>
            <Link href="/inscription" className="btn primary big">Créer ma carte en 2 minutes</Link>
          </div>
          <p className="small mute" style={{ marginTop: 16 }}>Premier mois offert, sans engagement.</p>
        </section>
        <section className="wrap grid2" style={{ alignItems: "stretch" }}>
          <div className="card stack">
            <h3>Offre {PLAN_COMMERCE.name}</h3>
            <p><span style={{ font: "800 44px var(--disp)" }}>{price(PLAN_COMMERCE.yearlyPerMonth)}</span> <span className="mute">/ mois, payé à l&apos;année</span></p>
            <p className="mute small">ou {price(PLAN_COMMERCE.monthly)} sans engagement au mois (−{yearlySavingPercent()} % à l&apos;année)</p>
            <ul className="stack small" style={{ paddingLeft: 18, gap: 6 }}>
              {PLAN_COMMERCE.features.map((f) => <li key={f}>{f}</li>)}
            </ul>
          </div>
          <div className="card stack">
            <h3>Comment ça marche</h3>
            <ol className="stack small" style={{ paddingLeft: 18, gap: 8 }}>
              <li>Vous créez votre carte : nom, couleurs, récompense.</li>
              <li>Vous affichez votre QR code en boutique : vos clients s&apos;inscrivent en 10 secondes.</li>
              <li>En caisse, vous scannez leur carte : le tampon est ajouté, la fraude bloquée.</li>
            </ol>
          </div>
        </section>
      </main>
      <footer className="wrap foot row between">
        <span>© {new Date().getFullYear()} Ritournel</span>
        <span className="row">
          <Link href="/mentions-legales">Mentions légales</Link>
          <Link href="/confidentialite">Confidentialité</Link>
          <Link href="/cgv">CGV</Link>
        </span>
      </footer>
    </>
  );
}
