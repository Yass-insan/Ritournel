import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { dateFr } from "@/lib/admin";
import { resolveFraud } from "../actions";
import { PageHead } from "../ui";

export const dynamic = "force-dynamic";

const LABELS: Record<string, string> = {
  "shop.create": "Commerce créé", "billing.checkout": "Page de paiement ouverte", "customer.delete": "Client supprimé", "customer.export": "Export RGPD d'un client",
  "staff.add": "Employé ajouté", "staff.disable": "Employé désactivé", "staff.enable": "Employé réactivé", "staff.reset_pin": "Code employé changé", "staff.locked": "Employé bloqué (codes faux)", "account.password": "Mot de passe changé", "account.mfa_enabled": "Double authentification activée", "billing.payment_failed": "Paiement échoué", "billing.sync": "Abonnement mis à jour par Stripe", "program.change": "Carte modifiée",
  "device.register": "Caisse enregistrée", "device.revoke": "Caisse retirée", "visit.force": "Passage forcé par le gérant", "reward.redeem": "Récompense offerte",
  "admin.suspend": "Suspendu par l'admin", "admin.unsuspend": "Réactivé par l'admin", "admin.trial_extend": "Essai prolongé par l'admin", "admin.gift_month": "Mois offert par l'admin", "admin.export": "Export CSV", "admin.note": "Note admin",
  "admin.promo_create": "Code promo créé", "admin.promo_enable": "Code promo réactivé", "admin.promo_disable": "Code promo désactivé", "admin.settings": "Réglages du site modifiés",
  "admin.grant": "Droits admin donnés", "admin.revoke": "Droits admin retirés", "admin.fraud_resolve": "Alerte fraude traitée",
};

export default async function ActivityPage({ searchParams }: { searchParams: Promise<{ action?: string }> }) {
  const { action = "" } = await searchParams;
  const db = createAdminClient();
  let q = db.from("audit_log").select("id, action, target, created_at, ip, shop_id, shops(name)").order("created_at", { ascending: false }).limit(200);
  if (action) q = q.like("action", `${action}%`);
  const [{ data: log }, { data: frauds }] = await Promise.all([
    q,
    db.from("fraud_alerts").select("id, message, created_at, shop_id, shops(name), staff(name)").eq("resolved", false).order("created_at", { ascending: false }).limit(100),
  ]);
  const name = (s: unknown) => (s as { name: string } | null)?.name;

  return (
    <div className="stack" style={{ gap: 20 }}>
      <PageHead title="Activité et fraude" sub="Les actions sensibles de tous les commerces, et les alertes à traiter." />
      <div className="card stack small">
        <h3>Alertes fraude ouvertes ({frauds?.length ?? 0})</h3>
        {(frauds ?? []).map((f) => (
          <div key={f.id} className="row between">
            <span>⚠ <Link className="acc" href={`/admin/commerces/${f.shop_id}`}>{name(f.shops) ?? "Commerce"}</Link> · {name(f.staff) ? `${name(f.staff)} : ` : ""}{f.message} <span className="mute">· {dateFr(f.created_at, true)}</span></span>
            <form action={resolveFraud}><input type="hidden" name="id" value={f.id} /><button className="btn">Traitée</button></form>
          </div>
        ))}
        {!frauds?.length && <p className="mute">Aucune alerte ouverte.</p>}
      </div>
      <div className="card" style={{ padding: 0, overflowX: "auto" }}>
        <div className="row between" style={{ padding: "16px 16px 0" }}>
          <h3>Journal</h3>
          <form className="row" style={{ gap: 8 }}>
            <select name="action" defaultValue={action} style={{ maxWidth: 220 }}>
              <option value="">Toutes les actions</option><option value="admin.">Actions admin</option><option value="billing.">Paiement</option>
              <option value="customer.">Clients (RGPD)</option><option value="staff.">Employés</option><option value="device.">Caisses</option><option value="visit.">Passages forcés</option><option value="shop.">Commerces</option>
            </select>
            <button className="btn">Filtrer</button>
          </form>
        </div>
        <table className="t">
          <thead><tr><th>Date</th><th>Commerce</th><th>Action</th><th>Adresse IP</th></tr></thead>
          <tbody>
            {(log ?? []).map((l) => (
              <tr key={l.id}>
                <td className="small mute">{dateFr(l.created_at, true)}</td>
                <td className="small">{l.shop_id ? <Link className="acc" href={`/admin/commerces/${l.shop_id}`}>{name(l.shops) ?? "–"}</Link> : <span className="mute">Plateforme</span>}</td>
                <td className="small">{LABELS[l.action] ?? l.action}{l.target ? <span className="mute"> · {String(l.target).slice(0, 24)}</span> : null}</td>
                <td className="small mute">{l.ip ? String(l.ip) : "–"}</td>
              </tr>
            ))}
            {!log?.length && <tr><td colSpan={4} className="mute">Rien pour l&apos;instant.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
