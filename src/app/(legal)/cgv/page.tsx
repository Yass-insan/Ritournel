import { PLAN_COMMERCE, price } from "@/lib/pricing";
export const metadata = { title: "Conditions générales de vente" };
export default function Page() {
  return (
    <article className="stack">
      <h2>Conditions générales de vente et d&apos;utilisation</h2>
      <p><b>Offre :</b> abonnement {PLAN_COMMERCE.name} à {price(PLAN_COMMERCE.monthly)} HT par mois sans engagement, ou {price(PLAN_COMMERCE.yearlyPerMonth)} HT par mois payé annuellement. Premier mois offert, une seule fois par commerce.</p>
      <p><b>Résiliation :</b> à tout moment depuis l&apos;espace Abonnement ; l&apos;accès reste ouvert jusqu&apos;à la fin de la période payée.</p>
      <p>[Clauses à compléter : garantie de remboursement, responsabilité, disponibilité, données, droit applicable.]</p>
    </article>
  );
}
