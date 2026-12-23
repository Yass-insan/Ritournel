import Link from "next/link";
import { createAdminClient } from "@/lib/supabase/admin";
import { allUsers } from "@/lib/admin-users";
import { requireAdmin } from "@/lib/auth";
import { dateFr } from "@/lib/admin";
import { setAdmin } from "../actions";
import { PageHead, ExportLink } from "../ui";

export const dynamic = "force-dynamic";

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requireAdmin();
  const { q = "" } = await searchParams;
  const db = createAdminClient();
  const [users, { data: profiles }, { data: members }] = await Promise.all([
    allUsers(),
    db.from("profiles").select("id, full_name, is_admin"),
    db.from("shop_members").select("user_id, shops(id, name)"),
  ]);
  const prof = new Map((profiles ?? []).map((p) => [p.id, p]));
  const shopsOf = new Map<string, { id: string; name: string }[]>();
  for (const m of members ?? []) {
    const s = m.shops as unknown as { id: string; name: string } | null;
    if (s) shopsOf.set(m.user_id, [...(shopsOf.get(m.user_id) ?? []), s]);
  }
  const needle = q.trim().toLowerCase();
  const list = users
    .filter((u) => !needle || (u.email ?? "").toLowerCase().includes(needle) || (prof.get(u.id)?.full_name ?? "").toLowerCase().includes(needle))
    .sort((a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? ""));

  return (
    <div className="stack" style={{ gap: 18 }}>
      <PageHead title="Utilisateurs" sub={`${users.length} compte${users.length > 1 ? "s" : ""} gérant ou administrateur`}><ExportLink type="utilisateurs" /></PageHead>
      <form className="row" style={{ gap: 10 }}><input name="q" defaultValue={q} placeholder="E-mail ou nom…" style={{ maxWidth: 360 }} /><button className="btn">Rechercher</button></form>
      <div className="card" style={{ padding: 0, overflowX: "auto" }}>
        <table className="t">
          <thead><tr><th>Compte</th><th>Commerce</th><th>E-mail confirmé</th><th>Inscrit le</th><th>Dernière connexion</th><th>Rôle</th><th /></tr></thead>
          <tbody>
            {list.map((u) => {
              const p = prof.get(u.id);
              return (
                <tr key={u.id}>
                  <td><b>{p?.full_name || "–"}</b><div className="xs mute">{u.email}</div></td>
                  <td className="small">{(shopsOf.get(u.id) ?? []).map((s) => <Link key={s.id} className="acc" href={`/admin/commerces/${s.id}`}>{s.name}</Link>)}{!shopsOf.get(u.id) && <span className="mute">–</span>}</td>
                  <td className="small">{u.email_confirmed_at ? "Oui" : <span className="tag warn">Non</span>}</td>
                  <td className="small mute">{dateFr(u.created_at)}</td>
                  <td className="small mute">{dateFr(u.last_sign_in_at, true)}</td>
                  <td>{p?.is_admin ? <span className="tag">Admin</span> : <span className="tag mute">Commerçant</span>}</td>
                  <td style={{ textAlign: "right" }}>
                    {u.id !== me.id && (
                      <form action={setAdmin}><input type="hidden" name="id" value={u.id} /><input type="hidden" name="on" value={p?.is_admin ? "0" : "1"} /><button className="btn">{p?.is_admin ? "Retirer admin" : "Rendre admin"}</button></form>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
