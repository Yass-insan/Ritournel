import Link from "next/link";
import { getSettings, euro, stripeDashboard } from "@/lib/admin";
import { stripe } from "@/lib/stripe";
import { env } from "@/lib/env";
import { SettingsForm } from "../Forms";
import { PageHead } from "../ui";
import { portalStatus } from "@/lib/portal";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const settings = await getSettings();
  const prices: { label: string; value: string; id: string }[] = [];
  for (const [label, id] of [["Mensuel", env.stripePriceMonthly], ["Annuel", env.stripePriceYearly]] as const) {
    try {
      const p = await stripe().prices.retrieve(id);
      prices.push({ label, id, value: `${euro((p.unit_amount ?? 0) / 100)} / ${p.recurring?.interval === "year" ? "an" : "mois"}${p.active ? "" : " (inactif)"}` });
    } catch {
      prices.push({ label, id, value: "Stripe indisponible" });
    }
  }
  const mfa = process.env.ADMIN_REQUIRE_MFA?.trim() === "true";
  const portal = await portalStatus();
  return (
    <div className="stack" style={{ gap: 20 }}>
      <PageHead title="Réglages du site" sub="Ces réglages s'appliquent tout de suite à tout le site." />
      <SettingsForm message={settings.maintenance_message} signupOpen={settings.signup_open} />
      <div className="grid2">
        <div className="card stack small">
          <h3>Tarifs facturés</h3>
          {prices.map((p) => <p key={p.id}><b>{p.label} :</b> {p.value} <a className="acc" href={stripeDashboard(`prices/${p.id}`)} target="_blank" rel="noreferrer">voir</a></p>)}
          <p className="mute">Pour changer un prix : créez un nouveau prix dans Stripe, puis remplacez son identifiant dans Vercel. Les abonnements en cours gardent leur ancien prix.</p>
        </div>
        <div className="card stack small">
          <h3>Sécurité de la console</h3>
          <p><b>Double authentification admin :</b> {mfa ? <span className="tag">Obligatoire</span> : <span className="tag warn">Désactivée (tests)</span>}</p>
          {!mfa && <p className="mute">À réactiver avant le lancement : variable Vercel <code>ADMIN_REQUIRE_MFA</code> = <code>true</code>, puis Redeploy.</p>}
          <p><Link className="acc" href="/app/compte">Changer mon mot de passe</Link></p>
        </div>
        <div className="card stack small">
          <h3>Portail client Stripe</h3>
          {portal.ok ? (
            <>
              <p><b>Portail Ritournel :</b> <span className="tag">Actif</span></p>
              <p><b>Raisons de l&apos;annulation :</b> {portal.reasons ? <span className="tag">Activées</span> : <span className="tag warn">Désactivées</span>}</p>
              <p className="mute">Les commerçants y changent leur carte bancaire, téléchargent leurs factures et résilient (fin de période payée). La raison choisie apparaît dans Analyses.</p>
              <p><a className="acc" href={stripeDashboard(`settings/billing/portal/${portal.id}`)} target="_blank" rel="noreferrer">Voir dans Stripe</a></p>
            </>
          ) : <p className="err">Portail indisponible ({portal.error}).</p>}
        </div>
      </div>
    </div>
  );
}
