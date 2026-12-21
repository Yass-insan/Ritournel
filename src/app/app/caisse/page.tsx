import { requireShop } from "@/lib/auth";
import { Register } from "@/components/register/Register";

export default async function OwnerRegisterPage() {
  const { shop } = await requireShop();
  return (
    <div className="stack" style={{ gap: 20 }}>
      <div><h2>Caisse</h2><p className="mute">Scannez la carte du client pour ajouter son passage.</p></div>
      <Register askAmount={shop.mechanic !== "stamps" || shop.min_amount_cents > 0} />
    </div>
  );
}
