import Link from "next/link";
import { notFound } from "next/navigation";
import { requireShop } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Pass } from "@/components/Pass";
import { customerStatus, eur } from "@/lib/program";
import { formatPhone } from "@/lib/phone";
import { deleteCustomer, saveNote } from "./actions";

const TX: Record<string, string> = { join: "Inscription", visit: "Passage", reward: "Récompense utilisée", adjust: "Correction", cashback_spend: "Cagnotte utilisée", renew: "Recharge" };
const SRC: Record<string, string> = { qr: "QR", wallet: "Wallet", manual: "manuel", dashboard: "tableau de bord", system: "" };

export default async function CustomerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erreur?: string }> }) {
  const { id } = await params;
  const { erreur } = await searchParams;
  const { shop, role } = await requireShop();
  const supabase = await createClient();
  const { data: c } = await supabase.from("customers").select("*, cards(*)").eq("id", id).eq("shop_id", shop.id).maybeSingle();
  if (!c) notFound();
  const card = c.cards as { id: string; stamps: number; points: number; cashback_cents: number; sessions_left: number; visits: number; rewards_redeemed: number; total_spent_cents: number; last_visit_at: string | null } | null;
  const { data: tx } = card ? await supabase.from("transactions").select("id, type, source, amount_cents, delta, created_at, staff(name)").eq("card_id", card.id).order("created_at", { ascending: false }).limit(50) : { data: [] };
  const st = customerStatus(card?.visits ?? 0, card?.last_visit_at ?? null, c.created_at);

  return (
    <div className="stack" style={{ gap: 22 }}>
      <Link href="/app/clients" className="small mute">← Clients</Link>
      <div className="row between"><h2>{c.name}</h2><span className={`tag ${st.tone}`}>{st.label}</span></div>
      <div className="grid2" style={{ alignItems: "start" }}>
        <div className="stack">
          {card && <Pass shop={shop} card={card} holder={c.name.split(" ")[0]} />}
          <div className="card stack small" style={{ gap: 6 }}>
            <p><b>Téléphone :</b> {formatPhone(c.phone) || "–"}</p>
            <p><b>E-mail :</b> {c.email || "–"}</p>
            <p><b>Anniversaire :</b> {c.birthday ? new Date(c.birthday).toLocaleDateString("fr-FR", { day: "numeric", month: "long", timeZone: "Europe/Paris" }) : "–"}</p>
            <p><b>Inscrit le :</b> {new Date(c.created_at).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}</p>
            <p><b>Total dépensé :</b> {eur(card?.total_spent_cents ?? 0)}</p>
            <p><b>Consentements :</b> SMS {c.consent_sms ? "oui" : "non"} · e-mail {c.consent_email ? "oui" : "non"}</p>
          </div>
          <form action={saveNote} className="card stack">
            <input type="hidden" name="id" value={c.id} />
            <label className="f">Note interne<textarea name="note" rows={3} defaultValue={c.note} maxLength={1000} /></label>
            <button className="btn">Enregistrer la note</button>
          </form>
        </div>
        <div className="stack">
          <div className="card stack">
            <h3>Historique</h3>
            {(tx ?? []).map((t) => (
              <div key={t.id} className="row between small">
                <span>{TX[t.type]}{t.amount_cents ? ` · ${eur(t.amount_cents)}` : ""} <span className="mute">{SRC[t.source] && `(${SRC[t.source]})`} {(t.staff as unknown as { name: string } | null)?.name ?? ""}</span></span>
                <span className="mute">{new Date(t.created_at).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" })}</span>
              </div>
            ))}
          </div>
          <div className="card stack small">
            <h3>Données personnelles (RGPD)</h3>
            <a className="btn" href={`/app/clients/${c.id}/export`}>Exporter ses données</a>
            {role === "owner" && (
              <form action={deleteCustomer} className="stack">
                <input type="hidden" name="id" value={c.id} />
                <label className="f">Pour supprimer définitivement ce client et sa carte, tapez SUPPRIMER<input name="confirm" autoComplete="off" /></label>
                {erreur && <p className="err">Tapez SUPPRIMER en majuscules pour confirmer.</p>}
                <button className="btn danger">Supprimer le client</button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
