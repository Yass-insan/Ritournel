import { requireShop } from "@/lib/auth";
import { qrSvg } from "@/lib/cards";
import { env } from "@/lib/env";
import { PrintButton } from "./PrintButton";

export default async function PosterPage() {
  const { shop } = await requireShop();
  const url = `${env.appUrl}/c/${shop.slug}`;
  const svg = await qrSvg(url);
  return (
    <div className="stack" style={{ gap: 20 }}>
      <div className="row between"><h2>Affiche QR</h2><PrintButton /></div>
      <p className="mute">Imprimez cette affiche et posez-la près de la caisse. Vos clients la scannent pour créer leur carte. Lien direct : <a className="acc" href={url}>{url}</a></p>
      <div id="poster" className="card" style={{ background: shop.color_bg, color: shop.color_fg, maxWidth: 520, textAlign: "center", padding: 40, display: "grid", gap: 18, justifyItems: "center" }}>
        <h2 style={{ color: shop.color_fg }}>Votre carte de fidélité {shop.name}</h2>
        <p style={{ fontSize: 18 }}>{shop.reward}</p>
        <div style={{ background: "#fff", padding: 18, borderRadius: 18, width: 260, height: 260 }} dangerouslySetInnerHTML={{ __html: svg }} />
        <p style={{ fontWeight: 700, fontSize: 18 }}>Scannez avec l&apos;appareil photo de votre téléphone</p>
        {shop.welcome_gift && <p>Cadeau de bienvenue : {shop.welcome_gift}</p>}
      </div>
      <style>{`@media print { .side, .main > *:not(.stack), .main .stack > *:not(#poster) { display: none !important } .shell { display: block } #poster { margin: 0 auto; box-shadow: none; border: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact } }`}</style>
    </div>
  );
}
