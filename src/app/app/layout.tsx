import Link from "next/link";
import { Logo } from "@/components/Logo";
import { getCurrentShop, requireUser } from "@/lib/auth";
import { signOut } from "@/app/connexion/actions";
import { NavLink } from "./NavLink";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const cur = await getCurrentShop();
  if (!cur) return <main className="narrow" style={{ paddingTop: 40 }}>{children}</main>;
  const { shop } = cur;
  return (
    <div className="shell">
      <aside className="side">
        <div style={{ padding: "0 8px 18px" }}><Logo href="/app" /></div>
        <NavLink href="/app">Tableau de bord</NavLink>
        <NavLink href="/app/caisse">Caisse</NavLink>
        <NavLink href="/app/clients">Clients</NavLink>
        <NavLink href="/app/carte">Ma carte</NavLink>
        <NavLink href="/app/affiche">Affiche QR</NavLink>
        <NavLink href="/app/equipe">Équipe</NavLink>
        <NavLink href="/app/abonnement">Abonnement</NavLink>
        <NavLink href="/app/compte">Compte et sécurité</NavLink>
        <div className="spacer" style={{ flex: 1 }} />
        <div className="who small" style={{ padding: "0 12px" }}>
          <b>{shop.name}</b>
          <div className="xs mute" style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{user.email}</div>
          <form action={signOut}><button className="link xs" style={{ marginTop: 8 }}>Se déconnecter</button></form>
        </div>
      </aside>
      <div className="main">
        {shop.suspended && <p className="banner" style={{ marginBottom: 20 }}>Votre compte est suspendu. Contactez le support.</p>}
        {!shop.suspended && !["trialing", "active", "past_due"].includes(shop.subscription_status) && (
          <p className="banner" style={{ marginBottom: 20 }}>
            Votre carte n&apos;est pas encore active : vos clients ne peuvent pas s&apos;inscrire ni recevoir de tampons. <Link href="/app/abonnement" className="acc">Activer mon mois offert</Link>
          </p>
        )}
        {shop.subscription_status === "past_due" && (
          <p className="banner" style={{ marginBottom: 20 }}>Le dernier paiement a échoué. <Link href="/app/abonnement" className="acc">Mettre à jour ma carte bancaire</Link></p>
        )}
        {children}
      </div>
    </div>
  );
}
