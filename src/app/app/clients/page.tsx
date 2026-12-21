import Link from "next/link";
import { requireShop } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { customerStatus, headline } from "@/lib/program";
import { formatPhone } from "@/lib/phone";

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const { shop } = await requireShop();
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80).replace(/[%_,()]/g, "");
  const page = Math.max(0, Number(sp.page ?? 0) || 0);
  const supabase = await createClient();
  let req = supabase.from("customers")
    .select("id, name, phone, email, created_at, cards(stamps, points, cashback_cents, sessions_left, visits, last_visit_at)", { count: "exact" })
    .eq("shop_id", shop.id).order("created_at", { ascending: false }).range(page * 50, page * 50 + 49);
  if (q) req = req.or(`name.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q.replace(/\s/g, "").replace(/^0/, "")}%`);
  const { data, count } = await req;
  type Row = { id: string; name: string; phone: string | null; email: string | null; created_at: string; cards: { stamps: number; points: number; cashback_cents: number; sessions_left: number; visits: number; last_visit_at: string | null } | null };
  const rows = (data ?? []) as unknown as Row[];

  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="row between"><h2>Clients</h2><span className="mute">{count ?? 0} au total</span></div>
      <form><input name="q" defaultValue={q} placeholder="Rechercher par nom, téléphone ou e-mail" style={{ maxWidth: 420 }} /></form>
      <div className="card" style={{ padding: 0, overflowX: "auto" }}>
        <table className="t">
          <thead><tr><th>Client</th><th>Contact</th><th>Carte</th><th>Visites</th><th>Dernière visite</th><th>Statut</th></tr></thead>
          <tbody>
            {rows.map((c) => {
              const st = customerStatus(c.cards?.visits ?? 0, c.cards?.last_visit_at ?? null, c.created_at);
              return (
                <tr key={c.id}>
                  <td><Link href={`/app/clients/${c.id}`} style={{ fontWeight: 600 }}>{c.name}</Link></td>
                  <td className="mute">{formatPhone(c.phone) || c.email}</td>
                  <td>{c.cards ? headline(shop, c.cards).value : "–"}</td>
                  <td>{c.cards?.visits ?? 0}</td>
                  <td className="mute">{c.cards?.last_visit_at ? new Date(c.cards.last_visit_at).toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" }) : "–"}</td>
                  <td><span className={`tag ${st.tone}`}>{st.label}</span></td>
                </tr>
              );
            })}
            {!rows.length && <tr><td colSpan={6} className="mute" style={{ padding: 24 }}>{q ? "Aucun client ne correspond." : "Pas encore de client. Affichez votre QR code en boutique pour les premières inscriptions."}</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="row">
        {page > 0 && <Link className="btn" href={`?q=${encodeURIComponent(q)}&page=${page - 1}`}>Précédents</Link>}
        {(count ?? 0) > (page + 1) * 50 && <Link className="btn" href={`?q=${encodeURIComponent(q)}&page=${page + 1}`}>Suivants</Link>}
      </div>
    </div>
  );
}
