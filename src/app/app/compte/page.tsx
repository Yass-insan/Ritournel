import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { MfaSetup, PasswordForm } from "./Forms";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ motdepasse?: string; admin?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const hasMfa = !!factors?.totp?.some((f) => f.status === "verified");
  return (
    <div className="stack" style={{ gap: 22, maxWidth: 620 }}>
      <h2>Compte et sécurité</h2>
      <div className="card stack small"><p><b>E-mail :</b> {user.email}</p></div>
      {sp.motdepasse && <p className="okmsg">Choisissez votre nouveau mot de passe ci-dessous.</p>}
      <div className="card stack"><h3>Mot de passe</h3><PasswordForm /></div>
      <div className="card stack">
        <h3>Double authentification</h3>
        {sp.admin && <p className="banner">La console d&apos;administration exige la double authentification sur cette session.</p>}
        {hasMfa ? <p className="okmsg">Activée. Un code vous sera demandé à chaque connexion.</p> : <MfaSetup />}
      </div>
    </div>
  );
}
