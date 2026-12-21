import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { setSuspended } from "./actions";

export const metadata: Metadata = { title: "Administration", robots: { index: false } };

export default async function AdminPage() {
  await requireAdmin();
  // lecture avec la clé serveur, après la vérification admin ci-dessus
  const supabase = createAdminClient();
  const [{ data: shops }, { data: log }] = await Promise.all([
    supabase.from("shops").select("id, name, slug, subscription_status, billing_interval, trial_ends_at, suspended, created_at, cards(count)").order("created_at", { ascending: false }).limit(200),
    supabase.from("audit_log").select("id, action, target, created_at, shop_id").order("created_at", { ascending: false }).limit(40),
  ]);
  const list = (shops ?? []) as unknown as { id: string; name: string; slug: string; subscription_status: string; billing_interval: string; suspended: boolean; created_at: string; cards: { count: number }[] }[];
  const paying = list.filter((s) => s.subscription_status === "active");
  const mrr = paying.reduce((t, s) => t + (s.billing_interval === "year" ? 9.99 : 14.99), 0);

  return (
    <main className="wrap stack" style={{ paddingTop: 24, paddingBottom: 60, gap: 22 }}>
      <div className="row between"><Logo href="/admin" /><span className="tag">Console admin</span></div>
      <div className="grid4">
        <div className="card kpi"><span className="small mute">Commerces</span><div className="v">{list.length}</div></div>
        <div className="card kpi"><span className="small mute">En essai</span><div className="v">{list.filter((s) => s.subscription_status === "trialing").length}</div></div>
        <div className="card kpi"><span className="small mute">Payants</span><div className="v">{paying.length}</div></div>
        <div className="card kpi"><span className="small mute">Revenu mensuel estimé (HT)</span><div className="v acc">{mrr.toLocaleString("fr-FR", { style: "currency", currency: "EUR" })}</div></div>
      </div>
      <div className="card" style={{ padding: 0, overflowX: "auto" }}>
        <table className="t">
          <thead><tr><th>Commerce</th><th>Statut</th><th>Clients</th><th>Créé le</th><th /></tr></thead>
          <tbody>
            {list.map((s) => (
              <tr key={s.id}>
                <td><b>{s.name}</b> <span className="xs mute">/{s.slug}</span></td>
                <td>{s.suspended ? <span className="tag bad">Suspendu</span> : <span className="tag">{s.subscription_status}</span>}</td>
                <td>{s.cards[0]?.count ?? 0}</td>
                <td className="mute">{new Date(s.created_at).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}</td>
                <td style={{ textAlign: "right" }}>
                  <form action={setSuspended}><input type="hidden" name="id" value={s.id} /><input type="hidden" name="suspended" value={s.suspended ? "0" : "1"} /><button className={`btn ${s.suspended ? "" : "danger"}`}>{s.suspended ? "Réactiver" : "Suspendre"}</button></form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="card stack small">
        <h3>Journal des actions sensibles</h3>
        {(log ?? []).map((l) => <p key={l.id}><span className="mute">{new Date(l.created_at).toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}</span> · {l.action} {l.target ? <span className="mute">({l.target.slice(0, 18)})</span> : null}</p>)}
      </div>
    </main>
  );
}
