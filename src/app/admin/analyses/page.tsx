import Link from "next/link";
import type Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { allUsers, ownersByShop } from "@/lib/admin-users";
import { stripe } from "@/lib/stripe";
import { env } from "@/lib/env";
import { daysAgoIso, dateFr, euro, isRitournelPrice, nowMs, stripeSubscriptions } from "@/lib/admin";
import { GiftForm } from "../Forms";
import { Kpi, PageHead, Status } from "../ui";

export const dynamic = "force-dynamic";

const PERIODS: [string, string][] = [["7", "7 jours"], ["30", "30 jours"], ["90", "3 mois"], ["365", "12 mois"]];
const REASONS: Record<string, string> = {
  too_expensive: "Trop cher", missing_features: "Il manque des fonctions", switched_service: "Passé chez un concurrent", unused: "Ne s'en sert pas assez",
  customer_service: "Service client", too_complex: "Trop compliqué", low_quality: "Qualité insuffisante", other: "Autre raison",
};
const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 1000) / 10} %` : "–");
const priceOf = (l: Stripe.InvoiceLineItem) => { const p = l.pricing?.price_details?.price; return typeof p === "string" ? p : p?.id; };
const monthlyAmount = (s: Stripe.Subscription) => s.items.data.filter((it) => isRitournelPrice(it.price.id)).reduce((t, it) => {
  const amt = ((it.price.unit_amount ?? 0) * (it.quantity ?? 1)) / 100;
  return t + (it.price.recurring?.interval === "year" ? amt / 12 : amt);
}, 0);
const intervalOf = (s: Stripe.Subscription) => (s.items.data.find((it) => isRitournelPrice(it.price.id))?.price.id === env.stripePriceMonthly ? "month" : "year");

export default async function AnalysesPage({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const { periode = "30" } = await searchParams;
  const days = PERIODS.some(([k]) => k === periode) ? Number(periode) : 30;
  const since = daysAgoIso(days), since30 = daysAgoIso(30);
  const sinceDay = since.slice(0, 10);
  const now = nowMs();
  const db = createAdminClient();

  const [users, { data: profiles }, { data: members }, { data: shops }, { data: stats }, { data: customers }, { data: tx }, { data: changes }, owners, stripeData] = await Promise.all([
    allUsers(),
    db.from("profiles").select("id, is_admin"),
    db.from("shop_members").select("user_id"),
    db.from("shops").select("id, name, slug, subscription_status, stripe_customer_id, stripe_subscription_id, trial_ends_at, suspended, created_at").order("created_at", { ascending: false }).limit(5000),
    db.from("site_stats").select("path, views").gte("day", sinceDay),
    db.from("customers").select("shop_id, created_at").limit(200000),
    db.from("transactions").select("shop_id, type").in("type", ["visit", "reward"]).gte("created_at", since30).limit(200000),
    db.from("audit_log").select("shop_id").eq("action", "program.change").limit(50000),
    ownersByShop(),
    stripeSubscriptions(),
  ]);

  /* ---------- tunnel de vente ---------- */
  const admins = new Set((profiles ?? []).filter((p) => p.is_admin).map((p) => p.id));
  const views = (path: string) => (stats ?? []).filter((s) => s.path === path).reduce((t, s) => t + s.views, 0);
  // les commerces de test (créés par un administrateur, ou dont le compte a été supprimé) ne comptent pas dans le tunnel
  const realShop = (id: string) => { const o = owners.get(id); return !!o && !admins.has(o.userId); };
  const newShops = (shops ?? []).filter((s) => s.created_at >= since && realShop(s.id));
  const trialed = newShops.filter((s) => s.stripe_subscription_id || s.trial_ends_at || s.subscription_status !== "none");
  const paying = newShops.filter((s) => ["active", "past_due", "unpaid"].includes(s.subscription_status));
  const funnel = [
    { label: "Visites de l'accueil", n: views("/"), hint: "personnes ayant ouvert la page d'accueil (une fois par onglet, sans cookie)" },
    { label: "Visites de l'inscription", n: views("/inscription"), hint: "page « Créer mon compte » ouverte" },
    { label: "Comptes créés", n: users.filter((u) => !admins.has(u.id) && (u.created_at ?? "") >= since).length, hint: "e-mail et mot de passe saisis" },
    { label: "Cartes commencées", n: newShops.length, hint: "commerce et carte de fidélité créés" },
    { label: "Essais activés", n: trialed.length, hint: "mois offert démarré (carte bancaire enregistrée ou essai offert)" },
    { label: "Passés au payant", n: paying.length, hint: "abonnement payant en cours" },
  ];
  const fmax = Math.max(1, ...funnel.map((f) => f.n));

  /* ---------- Stripe : résiliation, conversion, offres ---------- */
  const { subs, mrr, error: stripeErr } = stripeData;
  const t = (n: number | null | undefined) => (n ? n * 1000 : 0);
  const paidOnce = (s: Stripe.Subscription) => !s.trial_end || t(s.ended_at ?? s.canceled_at) > t(s.trial_end) + 86400000;
  const churned = subs.filter((s) => s.status === "canceled" && t(s.ended_at ?? s.canceled_at) >= now - days * 86400000 && paidOnce(s));
  const payingNow = subs.filter((s) => ["active", "past_due", "unpaid"].includes(s.status));
  const churnRate = pct(churned.length, payingNow.length + churned.length);
  const scheduled = subs.filter((s) => ["active", "trialing", "past_due"].includes(s.status) && (s.cancel_at_period_end || s.cancel_at));
  const leaving = [...subs.filter((s) => s.status === "canceled"), ...scheduled];
  const reasonCount = new Map<string, number>();
  for (const s of leaving) { const k = s.cancellation_details?.feedback ?? "none"; reasonCount.set(k, (reasonCount.get(k) ?? 0) + 1); }
  const comments = leaving.filter((s) => s.cancellation_details?.comment).slice(0, 20);

  const trialsDone = subs.filter((s) => s.trial_end && t(s.trial_end) < now && s.status !== "incomplete");
  const converted = trialsDone.filter((s) => ["active", "past_due", "unpaid"].includes(s.status) || (s.status === "canceled" && paidOnce(s)));
  const trialsNow = subs.filter((s) => s.status === "trialing").length;

  const plans = { month: { n: 0, mrr: 0, cash: 0 }, year: { n: 0, mrr: 0, cash: 0 } };
  for (const s of payingNow) { const k = intervalOf(s); plans[k].n++; plans[k].mrr += monthlyAmount(s); }
  let invoiceErr = "";
  try {
    const custShop = new Set((shops ?? []).map((x) => x.stripe_customer_id).filter(Boolean));
    let seen = 0;
    for await (const inv of stripe().invoices.list({ limit: 100, status: "paid", created: { gte: Math.floor((now - 365 * 86400000) / 1000) } })) {
      if (++seen > 3000) break;
      if (!custShop.has(typeof inv.customer === "string" ? inv.customer : inv.customer?.id ?? "")) continue;
      for (const l of inv.lines.data) {
        const id = priceOf(l);
        if (!isRitournelPrice(id)) continue;
        plans[id === env.stripePriceMonthly ? "month" : "year"].cash += l.amount / 100;
      }
    }
  } catch (e) { invoiceErr = (e as { type?: string }).type ?? "erreur"; }

  /* ---------- classement et installations inachevées ---------- */
  const visits = new Map<string, number>(), rewards = new Map<string, number>(), custCount = new Map<string, number>(), newCust = new Map<string, number>();
  for (const x of tx ?? []) (x.type === "visit" ? visits : rewards).set(x.shop_id, ((x.type === "visit" ? visits : rewards).get(x.shop_id) ?? 0) + 1);
  for (const c of customers ?? []) { custCount.set(c.shop_id, (custCount.get(c.shop_id) ?? 0) + 1); if (c.created_at >= since30) newCust.set(c.shop_id, (newCust.get(c.shop_id) ?? 0) + 1); }
  const ranking = (shops ?? []).filter((s) => !s.suspended).map((s) => ({ ...s, v: visits.get(s.id) ?? 0, r: rewards.get(s.id) ?? 0, nc: newCust.get(s.id) ?? 0, c: custCount.get(s.id) ?? 0 }))
    .filter((s) => s.v + s.nc > 0).sort((a, b) => b.v - a.v || b.nc - a.nc).slice(0, 20);

  const withShop = new Set((members ?? []).map((m) => m.user_id));
  const noShop = users.filter((u) => !admins.has(u.id) && !withShop.has(u.id)).sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));
  const customized = new Set((changes ?? []).map((c) => c.shop_id));
  const unfinished = (shops ?? []).filter((s) => !s.suspended && s.subscription_status !== "canceled").map((s) => ({
    ...s, card: customized.has(s.id), client: (custCount.get(s.id) ?? 0) > 0, sub: s.subscription_status !== "none" && s.subscription_status !== "incomplete",
  })).filter((s) => !s.card || !s.client || !s.sub);
  const ok = (b: boolean) => (b ? <span className="tag">Fait</span> : <span className="tag warn">À faire</span>);

  return (
    <div className="stack" style={{ gap: 22 }}>
      <PageHead title="Analyses" sub="Tunnel de vente, résiliations, formules, commerces les plus actifs et installations à relancer.">
        <form className="row" style={{ gap: 8 }}>
          <select name="periode" defaultValue={String(days)} style={{ maxWidth: 160 }}>{PERIODS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <button className="btn">Afficher</button>
        </form>
      </PageHead>
      {stripeErr && <p className="banner">Stripe ne répond pas ({stripeErr}) : les chiffres d&apos;abonnement sont incomplets.</p>}

      <div className="card stack">
        <h3>Tunnel de vente · {PERIODS.find(([k]) => Number(k) === days)?.[1]}</h3>
        <div className="stack" style={{ gap: 10 }}>
          {funnel.map((f, i) => (
            <div key={f.label} className="stack" style={{ gap: 4 }}>
              <div className="row between small"><span><b>{f.label}</b> <span className="xs mute">· {f.hint}</span></span><span><b>{f.n}</b>{i > 0 && funnel[i - 1].n >= f.n ? <span className="xs mute"> · {pct(f.n, funnel[i - 1].n)} de l&apos;étape précédente</span> : null}</span></div>
              <div style={{ height: 12, borderRadius: 6, background: "var(--line)" }}><div style={{ width: `${Math.max(f.n ? 2 : 0, (f.n / fmax) * 100)}%`, height: "100%", borderRadius: 6, background: "var(--acc)" }} /></div>
            </div>
          ))}
        </div>
        <p className="xs mute">Les visites sont comptées depuis le 23/12/2026 (mise en place du compteur). Robots exclus.</p>
      </div>

      <div className="grid4">
        <Kpi label={`Taux de résiliation · ${days} j`} value={churnRate} sub={`${churned.length} départ${churned.length > 1 ? "s" : ""} sur ${payingNow.length + churned.length} abonnés payants`} accent />
        <Kpi label="Essais convertis en payant" value={pct(converted.length, trialsDone.length)} sub={`${converted.length} sur ${trialsDone.length} essais terminés · ${trialsNow} en cours`} />
        <Kpi label="Résiliations programmées" value={scheduled.length} sub="partiront à la fin de la période payée" />
        <Kpi label="Revenu mensuel récurrent" value={euro(mrr)} sub={`${payingNow.length} abonné${payingNow.length > 1 ? "s" : ""} payant${payingNow.length > 1 ? "s" : ""}`} />
      </div>

      <div className="grid2">
        <div className="card stack small">
          <h3>Mensuel ou annuel</h3>
          <table className="t">
            <thead><tr><th>Formule</th><th>Abonnés</th><th>Part</th><th>Revenu mensuel</th><th>Encaissé 12 mois</th></tr></thead>
            <tbody>
              {(["year", "month"] as const).map((k) => (
                <tr key={k}><td><b>{k === "year" ? "Annuelle (119,88 €)" : "Mensuelle (14,99 €)"}</b></td><td>{plans[k].n}</td><td>{pct(plans[k].n, payingNow.length)}</td><td>{euro(plans[k].mrr)}</td><td>{euro(plans[k].cash)}</td></tr>
              ))}
            </tbody>
          </table>
          {invoiceErr && <p className="err">Factures Stripe indisponibles ({invoiceErr}).</p>}
          <p className="xs mute">Revenu mensuel : l&apos;annuel est ramené au mois. Encaissé : factures payées sur les 12 derniers mois, hors taxes.</p>
        </div>
        <div className="card stack small">
          <h3>Raisons de départ</h3>
          {leaving.length ? (
            <>
              {[...reasonCount.entries()].sort((a, b) => b[1] - a[1]).map(([k, n]) => (
                <div key={k} className="row between"><span>{k === "none" ? "Raison non indiquée" : REASONS[k] ?? k}</span><b>{n}</b></div>
              ))}
              {comments.map((s) => <p key={s.id} className="mute">« {s.cancellation_details?.comment} »</p>)}
            </>
          ) : <p className="mute">Aucune résiliation pour l&apos;instant.</p>}
          <p className="xs mute">Pour recueillir la raison, activez « Raisons de l&apos;annulation » dans Stripe : Paramètres › Facturation › Portail client.</p>
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflowX: "auto" }}>
        <div style={{ padding: "16px 16px 0" }}><h3>Commerces les plus actifs · 30 derniers jours</h3></div>
        <table className="t">
          <thead><tr><th>#</th><th>Commerce</th><th>Statut</th><th>Passages</th><th>Nouveaux clients</th><th>Récompenses</th><th>Clients au total</th></tr></thead>
          <tbody>
            {ranking.map((s, i) => (
              <tr key={s.id}><td>{i + 1}</td><td><Link className="acc" href={`/admin/commerces/${s.id}`}><b>{s.name}</b></Link></td><td><Status status={s.subscription_status} /></td><td><b>{s.v}</b></td><td>{s.nc}</td><td>{s.r}</td><td>{s.c}</td></tr>
            ))}
            {!ranking.length && <tr><td colSpan={7} className="mute">Aucune activité sur les 30 derniers jours.</td></tr>}
          </tbody>
        </table>
      </div>

      <div className="card" style={{ padding: 0, overflowX: "auto" }}>
        <div style={{ padding: "16px 16px 0" }} className="stack"><h3>Installations à terminer ({unfinished.length + noShop.length})</h3><p className="xs mute">Commerçants à relancer : il leur manque au moins une étape.</p></div>
        <table className="t">
          <thead><tr><th>Commerce</th><th>Gérant</th><th>Carte personnalisée</th><th>Mois offert ou abonnement</th><th>Premier client</th><th>Inscrit le</th><th /></tr></thead>
          <tbody>
            {noShop.map((u) => (
              <tr key={u.id}><td><span className="mute">Carte non créée</span></td><td className="small">{u.email}</td><td>{ok(false)}</td><td>{ok(false)}</td><td>{ok(false)}</td><td className="small mute">{dateFr(u.created_at)}</td><td /></tr>
            ))}
            {unfinished.map((s) => (
              <tr key={s.id}><td><Link className="acc" href={`/admin/commerces/${s.id}`}><b>{s.name}</b></Link></td><td className="small">{owners.get(s.id)?.email || "–"}</td><td>{ok(s.card)}</td><td>{ok(s.sub)}</td><td>{ok(s.client)}</td><td className="small mute">{dateFr(s.created_at)}</td><td style={{ minWidth: 150 }}>{!s.sub ? <GiftForm id={s.id} compact /> : null}</td></tr>
            ))}
            {!unfinished.length && !noShop.length && <tr><td colSpan={7} className="mute">Tous les commerçants ont terminé leur installation.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
