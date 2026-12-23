import type { Metadata } from "next";
import { Logo } from "@/components/Logo";
import { requireAdmin } from "@/lib/auth";
import { signOut } from "@/app/connexion/actions";
import { NavLink } from "@/app/app/NavLink";

export const metadata: Metadata = { title: "Administration", robots: { index: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  return (
    <div className="shell">
      <aside className="side">
        <div style={{ padding: "0 8px 18px" }}><Logo href="/admin" /></div>
        <NavLink href="/admin" exact>Vue d&apos;ensemble</NavLink>
        <NavLink href="/admin/analyses">Analyses</NavLink>
        <NavLink href="/admin/commerces">Commerces</NavLink>
        <NavLink href="/admin/paiements">Paiements</NavLink>
        <NavLink href="/admin/promos">Codes promo</NavLink>
        <NavLink href="/admin/utilisateurs">Utilisateurs</NavLink>
        <NavLink href="/admin/activite">Activité et fraude</NavLink>
        <NavLink href="/admin/reglages">Réglages du site</NavLink>
        <div className="spacer" style={{ flex: 1 }} />
        <div className="who small" style={{ padding: "0 12px" }}>
          <span className="tag">Super admin</span>
          <div className="xs mute" style={{ overflow: "hidden", textOverflow: "ellipsis", marginTop: 6 }}>{user.email}</div>
          <form action={signOut}><button className="link xs" style={{ marginTop: 8 }}>Se déconnecter</button></form>
        </div>
      </aside>
      <div className="main admin">{children}</div>
    </div>
  );
}
