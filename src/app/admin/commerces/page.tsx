import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { ownersByShop } from "@/lib/admin-users";
import { dateFr, STATUS } from "@/lib/admin";
import { daysAgoIso } from "@/lib/admin";
import { PageHead, Status, ExportLink } from "../ui";
import { GiftForm } from "../Forms";

export const dynamic = "force-dynamic";

const FILTERS: [string, string][] = [["", "Tous"], ["trialing", "Mois offert"], ["active", "Payants"], ["past_due", "Impayés"], ["none", "Non activés"], ["canceled", "Résiliés"], ["suspendu", "Suspendus"]];

export default async function ShopsPage({ searchParams }: { searchParams: Promise<{ q?: string; statut?: string }> }) {
  const { q = "", statut = "" } = await searchParams;
  const db = createAdminClient();
  const since30 = daysAgoIso(30);
  const [{ data: shops }, { data: customers }, { data: tx }, owners] = await Promise.all([
    db.from("shops").select("id, name, slug, trade, address, subscription_status, billing_interval, suspended, trial_ends_at, created_at").order("created_at", { ascending: false }).limit(2000),
    db.from("customers").select("shop_id").limit(100000),
    db.from("transactions").select("shop_id, created_at").eq("type", "visit").gte("created_at", since30).limit(100000),
    ownersByShop(),
  ]);
  const custCount = new Map<string, number>();
  for (const c of customers ?? []) custCount.set(c.shop_id, (custCount.get(c.shop_id) ?? 0) + 1);
  const visits = new Map<string, number>(), last = new Map<string, string>();
  for (const t of tx ?? []) { visits.set(t.shop_id, (visits.get(t.shop_id) ?? 0) + 1); if ((last.get(t.shop_id) ?? "") < t.created_at) last.set(t.shop_id, t.created_at); }

  const needle = q.trim().toLowerCase();
  const list = (shops ?? []).filter((s) => {
    if (statut === "suspendu" ? !s.suspended : statut === "past_due" ? !["past_due", "unpaid"].includes(s.subscription_status) : statut === "none" ? !["none", "incomplete"].includes(s.subscription_status) : statut && (s.subscription_status !== statut || s.suspended)) return false;
    if (!needle) return true;
    return [s.name, s.slug, s.address, owners.get(s.id)?.email ?? ""].some((v) => v.toLowerCase().includes(needle));
  });

  return (
    <div className="stack" style={{ gap: 18 }}>
      <PageHead title="Commerces" sub={`${list.length} affiché${list.length > 1 ? "s" : ""} sur ${shops?.length ?? 0}`}><ExportLink type="commerces" /></PageHead>
      <form className="row" style={{ gap: 10 }}>
        <input name="q" defaultValue={q} placeholder="Nom, adresse, e-mail du gérant…" style={{ maxWidth: 360 }} />
        <select name="statut" defaultValue={statut} style={{ maxWidth: 200 }}>{FILTERS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <button className="btn">Filtrer</button>
      </form>
      <div className="card" style={{ padding: 0, overflowX: "auto" }}>
        <table className="t">
          <thead><tr><th>Commerce</th><th>Gérant</th><th>Statut</th><th>Clients</th><th>Passages 30 j</th><th>Dernier passage</th><th>Inscrit le</th><th /></tr></thead>
          <tbody>
            {list.map((s) => (
              <tr key={s.id}>
                <td><Link href={`/admin/commerces/${s.id}`} className="acc"><b>{s.name}</b></Link><div className="xs mute">/{s.slug}{s.address ? ` · ${s.address}` : ""}</div></td>
                <td className="small">{owners.get(s.id)?.email || "–"}</td>
                <td><Status status={s.subscription_status} suspended={s.suspended} />{s.subscription_status === "trialing" && s.trial_ends_at ? <div className="xs mute">jusqu&apos;au {dateFr(s.trial_ends_at)}</div> : null}</td>
                <td>{custCount.get(s.id) ?? 0}</td>
                <td>{visits.get(s.id) ?? 0}</td>
                <td className="mute small">{dateFr(last.get(s.id))}</td>
                <td className="mute small">{dateFr(s.created_at)}</td>
                <td style={{ minWidth: 150 }}><GiftForm id={s.id} compact /></td>
              </tr>
            ))}
            {!list.length && <tr><td colSpan={8} className="mute">Aucun commerce ne correspond.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="xs mute">Statuts : {Object.values(STATUS).map((s) => s.label).filter((v, i, a) => a.indexOf(v) === i).join(", ")}.</p>
    </div>
  );
}
