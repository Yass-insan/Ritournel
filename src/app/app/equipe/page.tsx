import Link from "next/link";
import { requireShop } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getDeviceSession } from "@/lib/session";
import { Submit } from "@/components/Submit";
import { registerDevice, revokeDevice, toggleStaff } from "./actions";
import { AddStaffForm, ResetPinForm } from "./Forms";

export default async function TeamPage() {
  const { shop, role } = await requireShop();
  const supabase = await createClient();
  const [{ data: staff }, { data: devices }, { data: alerts }] = await Promise.all([
    supabase.from("staff").select("id, name, role_label, active, locked_until").eq("shop_id", shop.id).order("created_at"),
    supabase.from("devices").select("id, name, last_seen_at, revoked_at, created_at").eq("shop_id", shop.id).is("revoked_at", null).order("created_at"),
    supabase.from("fraud_alerts").select("id, message, created_at, staff(name)").eq("shop_id", shop.id).eq("resolved", false).order("created_at", { ascending: false }).limit(10),
  ]);
  const here = await getDeviceSession();
  const owner = role === "owner";

  return (
    <div className="stack" style={{ gap: 22, maxWidth: 860 }}>
      <h2>Équipe et caisse</h2>
      {!!alerts?.length && (
        <div className="card stack" style={{ borderColor: "color-mix(in srgb, var(--warn) 45%, transparent)" }}>
          <h3>Alertes anti-fraude</h3>
          {alerts.map((a) => <p key={a.id} className="small">⚠ {(a.staff as unknown as { name: string } | null)?.name ?? "Employé"} : {a.message} · {new Date(a.created_at).toLocaleString("fr-FR", { timeZone: "Europe/Paris" })}</p>)}
        </div>
      )}
      <div className="card stack">
        <h3>Employés</h3>
        <p className="small mute">Chaque employé ouvre la caisse avec son propre code à 4 chiffres. Vous savez qui a validé chaque passage.</p>
        <table className="t">
          <thead><tr><th>Prénom</th><th>Rôle</th><th>État</th><th /></tr></thead>
          <tbody>
            {staff?.map((s) => (
              <tr key={s.id}>
                <td>{s.name}</td><td className="mute">{s.role_label}</td>
                <td>{!s.active ? <span className="tag mute">Désactivé</span> : s.locked_until && new Date(s.locked_until) > new Date() ? <span className="tag bad">Bloqué</span> : <span className="tag">Actif</span>}</td>
                <td style={{ textAlign: "right" }}>{owner && (
                  <div className="row" style={{ justifyContent: "flex-end" }}>
                    <ResetPinForm id={s.id} />
                    <form action={toggleStaff}><input type="hidden" name="id" value={s.id} /><input type="hidden" name="active" value={s.active ? "0" : "1"} /><button className="btn">{s.active ? "Désactiver" : "Réactiver"}</button></form>
                  </div>
                )}</td>
              </tr>
            ))}
            {!staff?.length && <tr><td colSpan={4} className="mute">Aucun employé pour l&apos;instant.</td></tr>}
          </tbody>
        </table>
        {owner && <AddStaffForm />}
      </div>
      <div className="card stack">
        <h3>Appareils de caisse</h3>
        <p className="small mute">Enregistrez la tablette ou le téléphone de la boutique : vos employés y ouvriront la caisse sur <b>{process.env.NEXT_PUBLIC_APP_URL?.replace(/^https?:\/\//, "") || ""}/caisse</b> sans accès à votre compte.</p>
        {devices?.map((d) => (
          <div key={d.id} className="row between">
            <span>{d.name}{here?.deviceId === d.id && <span className="tag" style={{ marginLeft: 8 }}>Cet appareil</span>} <span className="xs mute">{d.last_seen_at ? `· utilisé le ${new Date(d.last_seen_at).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" })}` : ""}</span></span>
            {owner && <form action={revokeDevice}><input type="hidden" name="id" value={d.id} /><button className="btn danger">Retirer</button></form>}
          </div>
        ))}
        {owner && (here && devices?.some((d) => d.id === here.deviceId) ? (
          <Link href="/caisse" className="btn primary">Ouvrir la caisse employé sur cet appareil</Link>
        ) : (
          <form action={registerDevice} className="row">
            <input name="name" placeholder="Tablette comptoir" maxLength={40} style={{ maxWidth: 260 }} />
            <Submit className="btn primary">Enregistrer cet appareil comme caisse</Submit>
          </form>
        ))}
      </div>
    </div>
  );
}
