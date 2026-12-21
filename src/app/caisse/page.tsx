import type { Metadata } from "next";
import Link from "next/link";
import { Logo } from "@/components/Logo";
import { Register } from "@/components/register/Register";
import { createAdminClient } from "@/lib/supabase/admin";
import { getDeviceSession, getStaffSession } from "@/lib/session";
import { PinPad } from "./PinPad";
import { staffLogout } from "./actions";

export const metadata: Metadata = { title: "Caisse", robots: { index: false } };

export default async function StaffRegisterPage() {
  const device = await getDeviceSession();
  if (!device) {
    return (
      <main className="narrow stack" style={{ paddingTop: 48, gap: 18 }}>
        <Logo />
        <h2>Caisse</h2>
        <p className="mute">Cet appareil n&apos;est pas encore enregistré comme caisse. Le gérant doit se connecter une fois sur cet appareil, puis aller dans <b>Équipe</b> et choisir <b>Enregistrer cet appareil comme caisse</b>.</p>
        <Link href="/connexion?suite=/app/equipe" className="btn primary">Connexion du gérant</Link>
      </main>
    );
  }
  const db = createAdminClient();
  const { data: shop } = await db.from("shops").select("name, mechanic, min_amount_cents").eq("id", device.shopId).single();
  const staff = await getStaffSession();
  if (staff && staff.deviceId === device.deviceId) {
    return (
      <main className="wrap stack" style={{ paddingTop: 24, gap: 20 }}>
        <div className="row between">
          <Logo href="/caisse" />
          <form action={staffLogout} className="row"><span className="small mute">{shop?.name} · {staff.staffName}</span><button className="btn">Fermer ma session</button></form>
        </div>
        <Register askAmount={shop?.mechanic !== "stamps" || (shop?.min_amount_cents ?? 0) > 0} />
      </main>
    );
  }
  const { data: team } = await db.from("staff").select("id, name, role_label").eq("shop_id", device.shopId).eq("active", true).order("name");
  return (
    <main className="narrow stack" style={{ paddingTop: 40, gap: 18 }}>
      <Logo href="/caisse" />
      <div><h2>Ouvrir la caisse</h2><p className="mute">{shop?.name} · choisissez votre profil puis tapez votre code.</p></div>
      {team?.length ? <PinPad team={team} /> : <p className="card mute">Aucun employé n&apos;est encore créé. Le gérant peut en ajouter dans Équipe.</p>}
    </main>
  );
}
