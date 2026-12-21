import type Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { dateFr, stripeDashboard } from "@/lib/admin";
import { togglePromo } from "../actions";
import { PromoForm } from "../Forms";
import { PageHead } from "../ui";

export const dynamic = "force-dynamic";

const dur = (c: Stripe.Coupon | null) => !c ? "–" : c.duration === "once" ? "1er paiement" : c.duration === "forever" ? "pour toujours" : `${c.duration_in_months} mois`;

export default async function PromosPage() {
  let codes: Stripe.PromotionCode[] = [];
  let error = "";
  try {
    codes = (await stripe().promotionCodes.list({ limit: 100, expand: ["data.promotion.coupon"] })).data
      .filter((p) => p.metadata?.app === "ritournel");
  } catch (e) {
    error = (e as { type?: string }).type ?? "erreur";
  }
  return (
    <div className="stack" style={{ gap: 20 }}>
      <PageHead title="Codes promo" sub="Codes créés ici pour Ritournel. Les commerçants les saisissent sur la page de paiement.">
        <a className="btn" href={stripeDashboard("coupons")} target="_blank" rel="noreferrer">Voir dans Stripe</a>
      </PageHead>
      {error && <p className="banner">Stripe ne répond pas ({error}).</p>}
      <PromoForm />
      <div className="card" style={{ padding: 0, overflowX: "auto" }}>
        <table className="t">
          <thead><tr><th>Code</th><th>Réduction</th><th>Durée</th><th>Utilisations</th><th>Expire</th><th>État</th><th /></tr></thead>
          <tbody>
            {codes.map((p) => {
              const c = typeof p.promotion.coupon === "object" ? p.promotion.coupon : null;
              return (
                <tr key={p.id}>
                  <td><b>{p.code}</b></td>
                  <td>{c?.percent_off ? `−${c.percent_off} %` : c?.amount_off ? `−${(c.amount_off / 100).toLocaleString("fr-FR")} €` : "–"}</td>
                  <td className="small">{dur(c)}</td>
                  <td>{p.times_redeemed}{p.max_redemptions ? ` / ${p.max_redemptions}` : ""}</td>
                  <td className="small mute">{dateFr(p.expires_at)}</td>
                  <td>{p.active ? <span className="tag">Actif</span> : <span className="tag mute">Désactivé</span>}</td>
                  <td style={{ textAlign: "right" }}>
                    <form action={togglePromo}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="active" value={p.active ? "0" : "1"} /><button className={`btn ${p.active ? "danger" : ""}`}>{p.active ? "Désactiver" : "Réactiver"}</button></form>
                  </td>
                </tr>
              );
            })}
            {!codes.length && !error && <tr><td colSpan={7} className="mute">Aucun code promo pour l&apos;instant.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
