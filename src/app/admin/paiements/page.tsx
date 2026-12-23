import Link from "next/link";
import type Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { stripe } from "@/lib/stripe";
import { dateFr, euro, stripeDashboard, stripeSubscriptions } from "@/lib/admin";
import { Kpi, PageHead, ExportLink } from "../ui";

export const dynamic = "force-dynamic";

const INV: Record<string, [string, string]> = { paid: ["Payée", ""], open: ["En attente", "warn"], uncollectible: ["Irrécouvrable", "bad"], void: ["Annulée", "mute"], draft: ["Brouillon", "mute"] };
const SUB: Record<string, string> = { trialing: "Mois offert", active: "Actif", past_due: "Impayé", unpaid: "Impayé", canceled: "Résilié", incomplete: "Incomplet", incomplete_expired: "Expiré", paused: "En pause" };

export default async function PaymentsPage() {
  const db = createAdminClient();
  let invoices: Stripe.Invoice[] = [];
  let error = "";
  try {
    invoices = (await stripe().invoices.list({ limit: 100 })).data;
  } catch (e) {
    error = (e as { type?: string }).type ?? "erreur";
  }
  const [{ subs, mrr, error: subErr }, { data: shops }] = await Promise.all([
    stripeSubscriptions(),
    db.from("shops").select("id, name, stripe_customer_id").not("stripe_customer_id", "is", null),
  ]);
  const shopByCustomer = new Map((shops ?? []).map((s) => [s.stripe_customer_id as string, s]));
  const custId = (c: string | Stripe.Customer | Stripe.DeletedCustomer | null) => (typeof c === "string" ? c : c?.id ?? "");
  // seulement les factures des commerces Ritournel (le compte Stripe sert aussi à d'autres activités)
  invoices = invoices.filter((i) => shopByCustomer.has(custId(i.customer)));
  const monthStart = new Date(); monthStart.setDate(1); monthStart.setHours(0, 0, 0, 0);
  const paidThisMonth = invoices.filter((i) => i.status === "paid" && i.created * 1000 >= monthStart.getTime()).reduce((t, i) => t + i.amount_paid, 0) / 100;
  const count = (st: string[]) => subs.filter((s) => st.includes(s.status)).length;

  return (
    <div className="stack" style={{ gap: 20 }}>
      <PageHead title="Paiements" sub="Données en direct de Stripe, limitées aux abonnements Ritournel.">
        <div className="row" style={{ gap: 8 }}><ExportLink type="paiements" /><a className="btn" href={stripeDashboard("payments")} target="_blank" rel="noreferrer">Ouvrir Stripe</a></div>
      </PageHead>
      {(error || subErr) && <p className="banner">Stripe ne répond pas ({error || subErr}). Vérifiez la clé secrète dans Vercel.</p>}
      <div className="grid4">
        <Kpi label="Revenu mensuel récurrent" value={euro(mrr)} sub={`${euro(mrr * 12)} par an`} accent />
        <Kpi label="Encaissé ce mois-ci" value={euro(paidThisMonth)} sub="factures payées" />
        <Kpi label="Abonnements actifs" value={count(["active"])} sub={`${count(["trialing"])} en mois offert`} />
        <Kpi label="Impayés" value={count(["past_due", "unpaid"])} sub={`${count(["canceled"])} résiliés`} />
      </div>

      <div className="card" style={{ padding: 0, overflowX: "auto" }}>
        <div style={{ padding: "16px 16px 0" }}><h3>Abonnements</h3></div>
        <table className="t">
          <thead><tr><th>Commerce</th><th>Statut</th><th>Formule</th><th>Fin d&apos;essai</th><th>Prochaine échéance</th><th /></tr></thead>
          <tbody>
            {subs.slice(0, 100).map((s) => {
              const shop = shopByCustomer.get(custId(s.customer));
              const it = s.items.data[0];
              return (
                <tr key={s.id}>
                  <td>{shop ? <Link className="acc" href={`/admin/commerces/${shop.id}`}>{shop.name}</Link> : <span className="mute">{custId(s.customer)}</span>}</td>
                  <td><span className={`tag ${["past_due", "unpaid"].includes(s.status) ? "bad" : ["canceled", "incomplete_expired"].includes(s.status) ? "mute" : ""}`}>{SUB[s.status] ?? s.status}</span>{s.cancel_at_period_end ? <div className="xs mute">résiliation demandée</div> : null}</td>
                  <td className="small">{it ? `${euro((it.price.unit_amount ?? 0) / 100)} / ${it.price.recurring?.interval === "year" ? "an" : "mois"}` : "–"}</td>
                  <td className="small mute">{dateFr(s.trial_end)}</td>
                  <td className="small mute">{dateFr(it?.current_period_end)}</td>
                  <td style={{ textAlign: "right" }}><a className="small acc" href={stripeDashboard(`subscriptions/${s.id}`)} target="_blank" rel="noreferrer">Stripe</a></td>
                </tr>
              );
            })}
            {!subs.length && <tr><td colSpan={6} className="mute">Aucun abonnement pour l&apos;instant.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="card" style={{ padding: 0, overflowX: "auto" }}>
        <div style={{ padding: "16px 16px 0" }}><h3>Dernières factures</h3></div>
        <table className="t">
          <thead><tr><th>Date</th><th>Commerce</th><th>Montant</th><th>Statut</th><th /></tr></thead>
          <tbody>
            {invoices.map((i) => {
              const shop = shopByCustomer.get(custId(i.customer));
              const [label, tone] = INV[i.status ?? ""] ?? [i.status ?? "", "mute"];
              return (
                <tr key={i.id}>
                  <td className="small mute">{dateFr(i.created, true)}</td>
                  <td>{shop ? <Link className="acc" href={`/admin/commerces/${shop.id}`}>{shop.name}</Link> : <span className="small">{i.customer_name || i.customer_email || "–"}</span>}</td>
                  <td>{euro((i.status === "paid" ? i.amount_paid : i.amount_due) / 100)}</td>
                  <td><span className={`tag ${tone}`}>{label}</span></td>
                  <td style={{ textAlign: "right" }}>{i.hosted_invoice_url ? <a className="small acc" href={i.hosted_invoice_url} target="_blank" rel="noreferrer">Facture</a> : null} · <a className="small acc" href={stripeDashboard(`invoices/${i.id}`)} target="_blank" rel="noreferrer">Stripe</a></td>
                </tr>
              );
            })}
            {!invoices.length && <tr><td colSpan={5} className="mute">Aucune facture pour l&apos;instant.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="xs mute">Les remboursements et litiges se gèrent directement dans Stripe, pour garder une trace comptable propre.</p>
    </div>
  );
}
