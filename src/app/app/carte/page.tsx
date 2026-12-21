import { requireShop } from "@/lib/auth";
import { CardEditor } from "./CardEditor";

export default async function CardSettingsPage() {
  const { shop, role } = await requireShop();
  return (
    <div className="stack" style={{ gap: 20 }}>
      <h2>Ma carte</h2>
      {role !== "owner" && <p className="mute">Seul le propriétaire peut modifier la carte.</p>}
      <CardEditor shop={shop} />
    </div>
  );
}
