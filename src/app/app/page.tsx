import Link from "next/link";
import { requireShop } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { eur } from "@/lib/program";

interface Stats {
  customers: number; new_30: number; new_prev: number; visits_30: number; visits_prev: number;
  returning_revenue_30: number; returning_revenue_prev: number; active_30: number; away: number; lost: number;
  close_to_reward: number; rewards_30: number; weeks: { week: string; visits: number }[];
}

const trend = (a: number, b: number) => (b ? `${a >= b ? "+" : ""}${Math.round(((a - b) / b) * 100)} % vs mois précédent` : "");

export default async function Dashboard() {
  const { shop } = await requireShop();
  const supabase = await createClient();
  const { data } = await supabase.rpc("shop_dashboard", { p_shop: shop.id });
  const s = data as Stats;
  // 12 dernières semaines (lundi), y compris celles sans passage, pour un histogramme lisible
  const byWeek = new Map(s.weeks.map((w) => [String(w.week).slice(0, 10), w.visits]));
  const now = new Date();
  const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - ((now.getUTCDay() + 6) % 7)));
  const weeks = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(monday.getTime() - (11 - i) * 7 * 86400000);
    const key = d.toISOString().slice(0, 10);
    return { key, label: d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" }), visits: byWeek.get(key) ?? 0 };
  });
  const max = Math.max(1, ...weeks.map((w) => w.visits));

  return (
    <div className="stack" style={{ gap: 22 }}>
      <div className="row between">
        <div><h2>Bonjour 👋</h2><p className="mute">{shop.name} · les 30 derniers jours</p></div>
        <Link href="/app/caisse" className="btn primary">Ouvrir la caisse</Link>
      </div>
      <div className="grid4">
        <div className="card kpi" style={{ borderColor: "color-mix(in srgb, var(--acc) 40%, transparent)" }}>
          <span className="small mute">Chiffre d&apos;affaires des clients revenus</span>
          <div className="v acc">{eur(s.returning_revenue_30)}</div>
          <span className="xs mute">{trend(s.returning_revenue_30, s.returning_revenue_prev) || "Montants saisis en caisse"}</span>
        </div>
        <div className="card kpi"><span className="small mute">Passages</span><div className="v">{s.visits_30}</div><span className="xs mute">{trend(s.visits_30, s.visits_prev)}</span></div>
        <div className="card kpi"><span className="small mute">Clients</span><div className="v">{s.customers}</div><span className="xs mute">+{s.new_30} ce mois-ci</span></div>
        <div className="card kpi"><span className="small mute">Récompenses offertes</span><div className="v">{s.rewards_30}</div></div>
      </div>
      <div className="grid2">
        <div className="card stack">
          <h3>À surveiller</h3>
          <p><b className="acc">{s.close_to_reward}</b> client{s.close_to_reward > 1 ? "s" : ""} proche{s.close_to_reward > 1 ? "s" : ""} de la récompense</p>
          <p><b style={{ color: "var(--warn)" }}>{s.away}</b> client{s.away > 1 ? "s" : ""} sur le départ (pas venus depuis 3 semaines)</p>
          <p><b style={{ color: "var(--bad)" }}>{s.lost}</b> client{s.lost > 1 ? "s" : ""} perdu{s.lost > 1 ? "s" : ""} (plus de 45 jours)</p>
          <p className="xs mute">Les relances automatiques par SMS et notification arrivent avec le branchement du prestataire d&apos;envoi.</p>
        </div>
        <div className="card stack">
          <h3>Passages par semaine</h3>
          {s.weeks.length ? (
            <div className="stack" style={{ gap: 6 }}>
              <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 140 }} role="img" aria-label="Histogramme des passages sur 12 semaines">
                {weeks.map((w) => (
                  <div key={w.key} title={`Semaine du ${w.label} : ${w.visits} passage${w.visits > 1 ? "s" : ""}`} style={{ flex: 1, height: `${(w.visits / max) * 100}%`, minHeight: 3, background: w.visits ? "var(--acc)" : "var(--line)", borderRadius: "6px 6px 2px 2px" }} />
                ))}
              </div>
              <div className="row between xs mute"><span>{weeks[0].label}</span><span>Cette semaine : {weeks[11].visits}</span></div>
            </div>
          ) : <p className="mute small">Les premiers passages apparaîtront ici.</p>}
        </div>
      </div>
      {s.customers === 0 && (
        <div className="card stack">
          <h3>Pour démarrer</h3>
          <ol className="stack small" style={{ paddingLeft: 18, gap: 6 }}>
            <li><Link href="/app/carte" className="acc">Personnalisez votre carte</Link> : couleurs, récompense.</li>
            <li><Link href="/app/affiche" className="acc">Imprimez votre affiche QR</Link> et posez-la près de la caisse.</li>
            <li><Link href="/app/equipe" className="acc">Ajoutez vos employés</Link> et enregistrez la tablette de la boutique.</li>
          </ol>
        </div>
      )}
    </div>
  );
}
