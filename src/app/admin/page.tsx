import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { dateFr, euro, stripeSubscriptions, weekly } from "@/lib/admin";
import { daysAgoIso, nowMs } from "@/lib/admin";
import { Bars, Kpi, PageHead, Status } from "./ui";

export const dynamic = "force-dynamic";

type ShopRow = { id: string; name: string; slug: string; subscription_status: string; suspended: boolean; trial_ends_at: string | null; created_at: string };

export default async function AdminHome() {
  const db = createAdminClient();
  const since84 = daysAgoIso(84);
  const since30 = daysAgoIso(30);
  const [shopsRes, custTotal, cust30, txRes, fraudRes, stripeRes] = await Promise.all([
    db.from("shops").select("id, name, slug, subscription_status, suspended, trial_ends_at, created_at").order("created_at", { ascending: false }).limit(2000),
    db.from("cards").select("id", { count: "exact", head: true }),
    db.from("cards").select("id", { count: "exact", head: true }).gte("created_at", since30),
    db.from("transactions").select("type, created_at").in("type", ["visit", "reward"]).gte("created_at", since84).limit(50000),
    db.from("fraud_alerts").select("id", { count: "exact", head: true }).eq("resolved", false),
    stripeSubscriptions(),
  ]);
  const shops = (shopsRes.data ?? []) as ShopRow[];
  const tx = txRes.data ?? [];
  const by = (st: string[]) => shops.filter((s) => !s.suspended && st.includes(s.subscription_status));
  const trialing = by(["trialing"]), paying = by(["active"]), pastDue = by(["past_due", "unpaid"]), inactive = by(["none", "incomplete", "canceled"]);
  const suspended = shops.filter((s) => s.suspended);
  const visits30 = tx.filter((t) => t.type === "visit" && t.created_at >= since30).length;
  const rewards30 = tx.filter((t) => t.type === "reward" && t.created_at >= since30).length;
  const new30 = shops.filter((s) => s.created_at >= since30).length;
  const soon = trialing.filter((s) => s.trial_ends_at && new Date(s.trial_ends_at).getTime() < nowMs() + 7 * 86400000)
    .sort((a, b) => (a.trial_ends_at ?? "").localeCompare(b.trial_ends_at ?? ""));
  const ended = paying.length + by(["canceled"]).length;
  const conversion = ended ? `${Math.round((paying.length / ended) * 100)} % gardent l'abonnement après l'essai` : "pas encore d'essai terminé";

  return (
    <div className="stack" style={{ gap: 22 }}>
      <PageHead title="Vue d'ensemble" sub="Toute l'activité de Ritournel, en temps réel." />
      <div className="grid4">
        <Kpi label="Revenu mensuel récurrent" value={stripeRes.error ? "–" : euro(stripeRes.mrr)} sub={stripeRes.error ? `Stripe indisponible (${stripeRes.error})` : `soit ${euro(stripeRes.mrr * 12)} par an`} accent />
        <Kpi label="Commerces payants" value={paying.length} sub={conversion} />
        <Kpi label="En mois offert" value={trialing.length} sub={`${soon.length} finissent dans 7 jours`} />
        <Kpi label="Impayés" value={pastDue.length} sub={pastDue.length ? "à relancer" : "aucun"} />
      </div>
      <div className="grid4">
        <Kpi label="Commerces inscrits" value={shops.length} sub={`+${new30} ces 30 jours · ${inactive.length} non activés · ${suspended.length} suspendus`} />
        <Kpi label="Cartes de fidélité distribuées" value={custTotal.count ?? 0} sub={`+${cust30.count ?? 0} ces 30 jours`} />
        <Kpi label="Passages (30 jours)" value={visits30} sub={`${rewards30} récompenses offertes`} />
        <Kpi label="Alertes fraude ouvertes" value={fraudRes.count ?? 0} sub={<Link href="/admin/activite" className="acc">Voir</Link>} />
      </div>
      <div className="grid2">
        <div className="card stack"><h3>Nouveaux commerces par semaine</h3><Bars data={weekly(shops.map((s) => s.created_at))} label="Nouveaux commerces sur 12 semaines" /></div>
        <div className="card stack"><h3>Passages en caisse par semaine</h3><Bars data={weekly(tx.filter((t) => t.type === "visit").map((t) => t.created_at))} label="Passages sur 12 semaines" /></div>
      </div>
      <div className="grid2">
        <div className="card stack">
          <h3>Essais qui se terminent bientôt</h3>
          {soon.length ? soon.map((s) => (
            <div key={s.id} className="row between small"><Link href={`/admin/commerces/${s.id}`} className="acc">{s.name}</Link><span className="mute">fin le {dateFr(s.trial_ends_at)}</span></div>
          )) : <p className="mute small">Aucun essai ne se termine dans les 7 prochains jours.</p>}
          {pastDue.length > 0 && <><h3 style={{ marginTop: 10 }}>Impayés</h3>{pastDue.map((s) => <div key={s.id} className="row between small"><Link href={`/admin/commerces/${s.id}`} className="acc">{s.name}</Link><Status status={s.subscription_status} /></div>)}</>}
        </div>
        <div className="card stack">
          <div className="row between"><h3>Dernières inscriptions</h3><Link href="/admin/commerces" className="small acc">Tous les commerces</Link></div>
          {shops.slice(0, 6).map((s) => (
            <div key={s.id} className="row between small"><Link href={`/admin/commerces/${s.id}`} className="acc">{s.name}</Link><span className="row" style={{ gap: 8 }}><Status status={s.subscription_status} suspended={s.suspended} /><span className="mute">{dateFr(s.created_at)}</span></span></div>
          ))}
          {!shops.length && <p className="mute small">Aucun commerce pour l&apos;instant.</p>}
        </div>
      </div>
    </div>
  );
}
