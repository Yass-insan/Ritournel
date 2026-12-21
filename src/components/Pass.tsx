import { headline, progress, statusLine, type CardState, type ProgramShop } from "@/lib/program";

type PassShop = ProgramShop & { name: string; logo_url: string | null; color_bg: string; color_fg: string; color_accent: string };

/** Rendu de la carte de fidélité, identique sur la carte client, l'aperçu et la caisse. */
export function Pass({ shop, card, holder, children }: { shop: PassShop; card: CardState & { visits?: number; rewards_redeemed?: number }; holder: string; children?: React.ReactNode }) {
  const h = headline(shop, card);
  const style = { "--pb": shop.color_bg, "--pf": shop.color_fg, "--pa": shop.color_accent } as React.CSSProperties;
  return (
    <div className="pass" style={style}>
      <div className="ph">
        <div className="lg">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {shop.logo_url ? <img src={shop.logo_url} alt="" /> : shop.name.slice(0, 1).toUpperCase()}
        </div>
        <div className="nm">{shop.name}</div>
        <div style={{ textAlign: "right" }}><div className="lab">Nom</div><div className="val">{holder}</div></div>
      </div>
      <div className="strip">
        {shop.mechanic === "stamps" && shop.goal <= 20 ? (
          <div className="stamps" style={{ gridTemplateColumns: `repeat(${shop.goal > 10 ? 6 : 5}, 1fr)` }}>
            {Array.from({ length: shop.goal }, (_, i) => (
              <div key={i} className={`st ${i < card.stamps ? "on" : ""}`} aria-hidden>{i < card.stamps ? "★" : i === shop.goal - 1 ? "🎁" : ""}</div>
            ))}
          </div>
        ) : (
          <>
            <div className="lab">{h.label}</div>
            <div className="big">{h.value}</div>
            <div className="bar"><i style={{ width: `${Math.round(progress(shop, card) * 100)}%` }} /></div>
          </>
        )}
        <div className="small" style={{ marginTop: 12, fontWeight: 600 }}>{statusLine(shop, card)}</div>
      </div>
      <div className="fl">
        <div><div className="lab">{h.label}</div><div className="val">{h.value}</div></div>
        <div><div className="lab">Visites</div><div className="val">{card.visits ?? 0}</div></div>
        <div><div className="lab">Récompenses</div><div className="val">{card.rewards_redeemed ?? 0}</div></div>
      </div>
      {children}
    </div>
  );
}
