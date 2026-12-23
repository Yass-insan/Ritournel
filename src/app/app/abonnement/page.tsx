import { requireShop } from "@/lib/auth";
import { PLAN_COMMERCE, price, yearlySavingPercent, yearlyTotal } from "@/lib/pricing";
import { Submit } from "@/components/Submit";
import { openPortal, startCheckout } from "./actions";

const LABEL: Record<string, [string, string]> = {
  none: ["Pas encore activé", "mute"],
  trialing: ["Mois offert en cours", ""],
  active: ["Actif", ""],
  past_due: ["Paiement en retard", "warn"],
  unpaid: ["Impayé", "bad"],
  canceled: ["Résilié", "bad"],
  incomplete: ["Paiement à finaliser", "warn"],
};
const d = (s: string | null) => (s ? new Date(s).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" }) : "");

export default async function BillingPage({ searchParams }: { searchParams: Promise<{ ok?: string; bienvenue?: string; erreur?: string }> }) {
  const sp = await searchParams;
  const { shop, role } = await requireShop();
  const [label, tone] = LABEL[shop.subscription_status];
  const hasSub = !!shop.stripe_subscription_id && shop.subscription_status !== "canceled";

  return (
    <div className="stack" style={{ gap: 22, maxWidth: 760 }}>
      <h2>Abonnement</h2>
      {sp.erreur === "portail" ? <p className="err" role="alert">La gestion de l&apos;abonnement n&apos;a pas pu s&apos;ouvrir. Réessayez dans un instant ; si cela continue, contactez-nous.</p> : sp.erreur && <p className="err" role="alert">Le paiement n&apos;a pas pu s&apos;ouvrir. Réessayez dans un instant ; si cela continue, contactez-nous.</p>}
      {sp.bienvenue && <p className="okmsg">Votre carte est créée. Activez votre mois offert pour que vos clients puissent s&apos;inscrire.</p>}
      {sp.ok && <p className="okmsg">Merci ! Votre abonnement est enregistré. L&apos;activation peut prendre quelques secondes.</p>}
      <div className="card stack">
        <div className="row between"><h3>Offre {PLAN_COMMERCE.name}</h3><span className={`tag ${tone}`}>{label}</span></div>
        {shop.subscription_status === "trialing" && shop.trial_ends_at && <p className="mute">Gratuit jusqu&apos;au {d(shop.trial_ends_at)}. Aucun prélèvement avant cette date.</p>}
        {shop.current_period_end && hasSub && <p className="mute">{shop.cancel_at_period_end ? "Se termine le " : "Prochaine échéance le "}{d(shop.current_period_end)} · facturation {shop.billing_interval === "year" ? "annuelle" : "mensuelle"}.</p>}
        {role !== "owner" ? <p className="mute small">Seul le propriétaire du compte peut gérer l&apos;abonnement.</p> : hasSub ? (
          <form action={openPortal}><Submit className="btn">Gérer : carte bancaire, factures, résiliation</Submit></form>
        ) : (
          <form action={startCheckout} className="stack">
            <label className="check"><input type="radio" name="interval" value="year" defaultChecked={shop.billing_interval === "year"} /> <span><b>{price(PLAN_COMMERCE.yearlyPerMonth)} / mois</b>, payé à l&apos;année ({price(yearlyTotal())} HT, −{yearlySavingPercent()} %)</span></label>
            <label className="check"><input type="radio" name="interval" value="month" defaultChecked={shop.billing_interval === "month"} /> <span><b>{price(PLAN_COMMERCE.monthly)} / mois</b>, sans engagement</span></label>
            <Submit className="btn primary">{!shop.trial_ends_at ? "Activer mon mois offert" : "Reprendre mon abonnement"}</Submit>
            <p className="xs mute">Paiement sécurisé par Stripe. {!shop.trial_ends_at && "Votre carte bancaire est demandée mais rien n'est prélevé pendant 30 jours. "}Factures avec TVA disponibles à tout moment.</p>
          </form>
        )}
      </div>
    </div>
  );
}
