import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { ownersByShop } from "@/lib/admin-users";
import { dateFr, euro, stripeDashboard } from "@/lib/admin";
import { daysAgoIso } from "@/lib/admin";
import { env } from "@/lib/env";
import { trade } from "@/lib/trades";
import { MECHANICS } from "@/lib/program";
import { resolveFraud, setSuspended } from "../../actions";
import { GiftForm, NoteForm, TrialForm } from "../../Forms";
import { Kpi, Status } from "../../ui";

export const dynamic = "force-dynamic";

const TX: Record<string, string> = { join: "Inscription", visit: "Passage", reward: "Récompense", adjust: "Ajustement", cashback_spend: "Cagnotte utilisée", renew: "Renouvellement" };

export default async function ShopDetail({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const db = createAdminClient();
  const since30 = daysAgoIso(30);
  const [{ data: shop }, custRes, cards30, visitsAll, visits30, rewards, { data: tx }, { data: staff }, { data: devices }, { data: frauds }, { data: log }, { data: note }, owners] = await Promise.all([
    db.from("shops").select("*").eq("id", id).maybeSingle(),
    db.from("cards").select("id", { count: "exact", head: true }).eq("shop_id", id),
    db.from("cards").select("id", { count: "exact", head: true }).eq("shop_id", id).gte("created_at", since30),
    db.from("transactions").select("id", { count: "exact", head: true }).eq("shop_id", id).eq("type", "visit"),
    db.from("transactions").select("amount_cents", { count: "exact" }).eq("shop_id", id).eq("type", "visit").gte("created_at", since30).limit(50000),
    db.from("transactions").select("id", { count: "exact", head: true }).eq("shop_id", id).eq("type", "reward"),
    db.from("transactions").select("id, type, source, amount_cents, created_at, staff(name)").eq("shop_id", id).order("created_at", { ascending: false }).limit(15),
    db.from("staff").select("id, name, role_label, active, locked_until").eq("shop_id", id).order("created_at"),
    db.from("devices").select("id, name, last_seen_at, revoked_at").eq("shop_id", id).order("created_at"),
    db.from("fraud_alerts").select("id, message, resolved, created_at").eq("shop_id", id).order("created_at", { ascending: false }).limit(20),
    db.from("audit_log").select("id, action, target, created_at").eq("shop_id", id).order("created_at", { ascending: false }).limit(30),
    db.from("admin_notes").select("note").eq("shop_id", id).maybeSingle(),
    ownersByShop(),
  ]);
  if (!shop) notFound();
  const owner = owners.get(id);
  const revenue = (visits30.data ?? []).reduce((t, x) => t + (x.amount_cents ?? 0), 0);
  const mech = MECHANICS.find((m) => m.k === shop.mechanic)?.label ?? shop.mechanic;

  return (
    <div className="stack" style={{ gap: 20 }}>
      <Link href="/admin/commerces" className="small mute">← Commerces</Link>
      <div className="row between" style={{ alignItems: "flex-end" }}>
        <div className="stack" style={{ gap: 6 }}>
          <h2>{shop.name}</h2>
          <div className="row" style={{ gap: 8 }}><Status status={shop.subscription_status} suspended={shop.suspended} /><span className="small mute">{trade(shop.trade).label}{shop.address ? ` · ${shop.address}` : ""}</span></div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          {owner?.email && <a className="btn" href={`mailto:${owner.email}`}>Écrire au gérant</a>}
          <a className="btn" href={`${env.appUrl}/c/${shop.slug}`} target="_blank" rel="noreferrer">Page d&apos;inscription</a>
          <form action={setSuspended}><input type="hidden" name="id" value={shop.id} /><input type="hidden" name="suspended" value={shop.suspended ? "0" : "1"} /><button className={`btn ${shop.suspended ? "primary" : "danger"}`}>{shop.suspended ? "Réactiver" : "Suspendre"}</button></form>
        </div>
      </div>

      <div className="grid4">
        <Kpi label="Cartes de fidélité distribuées" value={custRes.count ?? 0} sub={`+${cards30.count ?? 0} ces 30 jours`} accent />
        <Kpi label="Passages (30 jours)" value={visits30.count ?? 0} sub={`${visitsAll.count ?? 0} au total`} />
        <Kpi label="Récompenses offertes" value={rewards.count ?? 0} />
        <Kpi label="Achats saisis en caisse (30 jours)" value={euro(revenue / 100)} />
      </div>

      <div className="grid2">
        <div className="card stack small">
          <h3>Gérant et commerce</h3>
          <p><b>E-mail :</b> {owner?.email || "–"}</p>
          <p><b>Inscrit le :</b> {dateFr(shop.created_at, true)}</p>
          <p><b>Adresse publique :</b> <a className="acc" href={`${env.appUrl}/c/${shop.slug}`} target="_blank" rel="noreferrer">/c/{shop.slug}</a></p>
          <p><b>Programme :</b> {mech} · objectif {shop.goal} · {shop.reward}</p>
          <p><b>Cadeau de bienvenue :</b> {shop.welcome_gift || "–"}</p>
          <p><b>Délai anti-fraude :</b> {shop.min_interval_minutes} min entre deux passages</p>
        </div>
        <div className="card stack small">
          <h3>Abonnement</h3>
          <p><b>Statut :</b> <Status status={shop.subscription_status} suspended={shop.suspended} /></p>
          <p><b>Formule :</b> {shop.billing_interval === "month" ? "Mensuelle (14,99 €)" : "Annuelle (119,88 €)"}</p>
          <p><b>Fin de l&apos;essai :</b> {dateFr(shop.trial_ends_at)}</p>
          <p><b>Prochaine échéance :</b> {dateFr(shop.current_period_end)}{shop.cancel_at_period_end ? " · résiliation demandée" : ""}</p>
          <p><b>Stripe :</b>{" "}
            {shop.stripe_customer_id ? <a className="acc" href={stripeDashboard(`customers/${shop.stripe_customer_id}`)} target="_blank" rel="noreferrer">fiche client</a> : "pas encore de client"}
            {shop.stripe_subscription_id ? <> · <a className="acc" href={stripeDashboard(`subscriptions/${shop.stripe_subscription_id}`)} target="_blank" rel="noreferrer">abonnement</a></> : null}
          </p>
          <div style={{ marginTop: 6 }}><GiftForm id={shop.id} /></div>
          <p className="xs mute">En essai : 30 jours de plus. Abonné : le montant d&apos;un mois est déduit de sa prochaine facture.</p>
          <div style={{ marginTop: 6 }}><TrialForm id={shop.id} /></div>
        </div>
      </div>

      <div className="grid2">
        <div className="card stack small">
          <h3>Équipe et appareils</h3>
          {(staff ?? []).map((s) => <p key={s.id}>{s.name} <span className="mute">· {s.role_label || "Employé"}</span> {s.active ? <span className="tag">Actif</span> : <span className="tag mute">Désactivé</span>} {s.locked_until && new Date(s.locked_until) > new Date() ? <span className="tag bad">Bloqué</span> : null}</p>)}
          {!staff?.length && <p className="mute">Aucun employé.</p>}
          {(devices ?? []).map((d) => <p key={d.id}>📱 {d.name} <span className="mute">· {d.revoked_at ? "retiré" : `vu le ${dateFr(d.last_seen_at)}`}</span></p>)}
          {!devices?.length && <p className="mute">Aucun appareil de caisse.</p>}
        </div>
        <div className="card stack small">
          <h3>Note interne</h3>
          <NoteForm id={shop.id} note={note?.note ?? ""} />
        </div>
      </div>

      <div className="grid2">
        <div className="card stack small">
          <h3>Derniers mouvements</h3>
          {(tx ?? []).map((t) => <p key={t.id}><span className="mute">{dateFr(t.created_at, true)}</span> · {TX[t.type] ?? t.type} <span className="mute">({t.source}{(t.staff as unknown as { name: string } | null)?.name ? ` · ${(t.staff as unknown as { name: string }).name}` : ""})</span>{t.amount_cents ? ` · ${euro(t.amount_cents / 100)}` : ""}</p>)}
          {!tx?.length && <p className="mute">Aucun mouvement.</p>}
        </div>
        <div className="card stack small">
          <h3>Alertes fraude</h3>
          {(frauds ?? []).map((f) => (
            <div key={f.id} className="row between"><span>{f.resolved ? "✓" : "⚠"} {f.message} <span className="mute">· {dateFr(f.created_at, true)}</span></span>
              {!f.resolved && <form action={resolveFraud}><input type="hidden" name="id" value={f.id} /><button className="btn">Traitée</button></form>}</div>
          ))}
          {!frauds?.length && <p className="mute">Aucune alerte.</p>}
          <h3 style={{ marginTop: 10 }}>Journal</h3>
          {(log ?? []).map((l) => <p key={l.id}><span className="mute">{dateFr(l.created_at, true)}</span> · {l.action}</p>)}
        </div>
      </div>
    </div>
  );
}
