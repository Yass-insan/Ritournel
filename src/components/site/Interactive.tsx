"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Pass } from "@/components/Pass";
import { MECHANICS, type Mechanic } from "@/lib/program";
import { TRADES, trade } from "@/lib/trades";
import { PLAN_COMMERCE, price, yearlySavingPercent, yearlyTotal } from "@/lib/pricing";
import { COLORS, DEMO, demoCard } from "./demo";

/* ---------- Téléphone du hero : les cartes défilent ---------- */
export function HeroPhone() {
  const [order, setOrder] = useState([0, 1, 2, 3]);
  const [auto, setAuto] = useState(true);
  const [clock, setClock] = useState("9:41");
  useEffect(() => {
    const tick = () => { const d = new Date(); setClock(`${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`); };
    tick();
    const t = setInterval(tick, 30000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!auto) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const t = setInterval(() => { if (!document.hidden) setOrder((o) => [o[o.length - 1], ...o.slice(0, -1)]); }, 4200);
    return () => clearInterval(t);
  }, [auto]);
  const sel = order[order.length - 1];
  const d = DEMO[sel];
  const pick = (i: number) => { setAuto(false); setOrder((o) => [...o.filter((x) => x !== i), i]); };

  return (
    <div className="hero-stage">
      <div className="iphone" aria-label="Exemple de cartes de fidélité dans un téléphone" role="img">
        <div className="scr">
          <div className="island" />
          <div className="sbar"><span>{clock}</span><span className="sig" aria-hidden><i /><i /><i /><i /></span></div>
          <div className="wallet">
            <div className="wh"><b>Cartes</b></div>
            <div className="pstack">
              {DEMO.map((x, i) => {
                const pos = order.indexOf(i);
                const top = i === sel ? 0 : 350 + pos * 44;
                return (
                  <button type="button" key={x.shop.name} className="pc" onClick={() => pick(i)} aria-label={`Voir la carte ${x.shop.name}`}
                    style={{ top, zIndex: i === sel ? 10 : pos + 1, transform: i === sel ? "none" : "scale(.97)" }}>
                    <Pass shop={x.shop} card={x.card} holder="Camille" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      <div className="float n1" aria-hidden>
        <div className="ic" style={{ background: d.shop.color_bg, color: d.shop.color_fg }}>{d.shop.name[0]}</div>
        <div><b>{d.shop.name}</b><span>{d.msg}</span></div>
      </div>
      <div className="float n2" aria-hidden><span className="xs">Chiffre d&apos;affaires des clients revenus</span><div className="bignum gt">2 292 €</div><span className="xs okc">exemple de tableau de bord</span></div>
      <div className="float n3" aria-hidden><span className="yes">✓</span><span><b>+1 tampon</b> · Léa B. est revenue</span></div>
    </div>
  );
}

/* ---------- Composeur : la carte se dessine en direct ---------- */
export function Composer() {
  const [name, setName] = useState("");
  const [tk, setTk] = useState("boulangerie");
  const [mech, setMech] = useState<Mechanic>("stamps");
  const [col, setCol] = useState(0);
  const [goal, setGoal] = useState(10);
  const t = trade(tk);

  const pickTrade = (k: string) => {
    const nt = trade(k);
    setTk(k); setMech(nt.mechanic);
    setGoal(nt.mechanic === "stamps" || nt.mechanic === "sub" ? nt.goal : 10);
    const ci = COLORS.findIndex((c) => c[0] === nt.colors[0]);
    if (ci >= 0) setCol(ci);
  };
  const reward = mech === "cashback" ? "5 % reversés en cagnotte" : mech === t.mechanic ? t.reward : mech === "points" ? "Une récompense à 100 points" : mech === "sub" ? `Carte de ${goal} séances` : "Une récompense offerte";
  const c = COLORS[col];
  const shop = {
    name: name.trim() || `${t.label === "Autre commerce" ? "Votre commerce" : t.label}`,
    mechanic: mech, goal: mech === "points" ? 100 : goal, reward, cashback_percent: 5,
    logo_url: null, color_bg: c[0], color_fg: c[1], color_accent: c[2],
  };
  const card = demoCard({
    stamps: Math.max(1, Math.round(goal * 0.6)), points: 60, cashback_cents: 640, sessions_left: Math.max(1, Math.round(goal * 0.6)), visits: 6,
  });
  const goalLabel = mech === "stamps" ? `${goal} tampons` : mech === "sub" ? `${goal} séances` : mech === "points" ? "100 points" : "5 %";
  const stepper = mech === "stamps" || mech === "sub";

  return (
    <div className="slab comp">
      <div className="comp-pass"><Pass shop={shop} card={card} holder="Camille" /></div>
      <div className="ctl">
        <label className="lab" htmlFor="cName">Votre commerce</label>
        <input id="cName" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nom de votre commerce" maxLength={26} />
        <div className="lab">Votre métier</div>
        <div className="pills">{TRADES.map((x) => <button type="button" key={x.k} className={x.k === tk ? "on" : ""} onClick={() => pickTrade(x.k)}>{x.label}</button>)}</div>
        <div className="lab">Type de carte</div>
        <div className="pills">{MECHANICS.map((m) => <button type="button" key={m.k} className={m.k === mech ? "on" : ""} onClick={() => setMech(m.k)}>{m.label}</button>)}</div>
        <div className="lab">Sa couleur</div>
        <div className="dots-c">{COLORS.map((p, i) => <button type="button" key={i} className={i === col ? "on" : ""} onClick={() => setCol(i)} aria-label={`Couleur ${i + 1}`} style={{ background: `linear-gradient(135deg, ${p[0]} 50%, ${p[2]} 50%)` }} />)}</div>
        <div className="lab">Sa récompense</div>
        <div className="row">
          <div className="stepper">
            <button type="button" disabled={!stepper || goal <= 3} onClick={() => setGoal((g) => g - 1)} aria-label="Moins">−</button>
            <b>{goalLabel}</b>
            <button type="button" disabled={!stepper || goal >= 20} onClick={() => setGoal((g) => g + 1)} aria-label="Plus">+</button>
          </div>
          <span className="mute">{reward}</span>
        </div>
        <div className="row" style={{ marginTop: 8 }}>
          <Link className="btn primary big" href="/inscription">Créer cette carte</Link>
          <span className="xs mute">1er mois offert · sans engagement</span>
        </div>
      </div>
    </div>
  );
}

/* ---------- Simulateur de gains ---------- */
export function Roi() {
  const [perDay, setPerDay] = useState(80);
  const [basket, setBasket] = useState(9);
  const [share, setShare] = useState(35);
  const r = useMemo(() => {
    const monthlyClients = perDay * 26 * 0.12; // clients différents par mois, estimation prudente
    const members = Math.round(monthlyClients * (share / 100));
    const extraVisits = Math.round(members / 2);
    const extra = Math.round(extraVisits * basket);
    return { members, extraVisits, extra, ratio: Math.max(1, Math.round(extra / PLAN_COMMERCE.yearlyPerMonth)) };
  }, [perDay, basket, share]);
  return (
    <div className="roi">
      <div className="stack" style={{ gap: 18 }}>
        <span className="k">Simulateur</span>
        <h2>Ce qu&apos;une carte peut <span className="gt">vous rapporter.</span></h2>
        <label className="rg">Clients par jour : <output>{perDay}</output><input type="range" min={10} max={400} value={perDay} onChange={(e) => setPerDay(+e.target.value)} /></label>
        <label className="rg">Panier moyen : <output>{basket} €</output><input type="range" min={3} max={90} value={basket} onChange={(e) => setBasket(+e.target.value)} /></label>
        <label className="rg">Part des clients qui prennent la carte : <output>{share} %</output><input type="range" min={5} max={80} value={share} onChange={(e) => setShare(+e.target.value)} /></label>
        <p className="xs mute">Hypothèse : une visite de plus tous les deux mois par client inscrit, 6 jours d&apos;ouverture par semaine. Estimation, pas une promesse.</p>
      </div>
      <div className="out">
        <div className="small" style={{ fontWeight: 600 }}>Chiffre d&apos;affaires en plus, par mois</div>
        <div className="bignum gt">{r.extra.toLocaleString("fr-FR")} €</div>
        <p className="mute">Environ {r.members} clients inscrits par mois et {r.extraVisits} visites en plus. L&apos;offre {PLAN_COMMERCE.name} coûte {price(PLAN_COMMERCE.yearlyPerMonth)} HT par mois en annuel.</p>
        <Link className="btn primary big" href="/inscription" style={{ marginTop: 20, justifySelf: "start" }}>Essayer 1 mois offert</Link>
      </div>
    </div>
  );
}

/* ---------- Tarif avec bascule mensuel / annuel ---------- */
export function Pricing() {
  const [yearly, setYearly] = useState(true);
  return (
    <div className="stack" style={{ gap: 26, justifyItems: "center" }}>
      <div className="billing" role="group" aria-label="Facturation">
        <button type="button" className={!yearly ? "on" : ""} onClick={() => setYearly(false)} aria-pressed={!yearly}>Mensuel</button>
        <button type="button" className={yearly ? "on" : ""} onClick={() => setYearly(true)} aria-pressed={yearly}>Annuel · −{yearlySavingPercent()} %</button>
      </div>
      <div className="plan">
        <span className="badge">Premier mois offert</span>
        <h3>{PLAN_COMMERCE.name}</h3>
        <div className="amt"><b className="gt">{price(yearly ? PLAN_COMMERCE.yearlyPerMonth : PLAN_COMMERCE.monthly)}</b><span>HT / mois</span></div>
        <p className="xs mute">{yearly ? `Facturé ${price(yearlyTotal())} HT par an au lieu de ${price(PLAN_COMMERCE.monthly * 12)}.` : "Sans engagement, résiliable à tout moment."}</p>
        <ul className="ticks-l">{PLAN_COMMERCE.features.map((f) => <li key={f}>{f}</li>)}</ul>
        <ul className="ticks-l soon">{PLAN_COMMERCE.soon.map((f) => <li key={f}>{f} <span className="soon-tag">Bientôt</span></li>)}</ul>
        <Link className="btn primary big block" href="/inscription">Commencer mon mois offert</Link>
        <p className="xs mute" style={{ textAlign: "center" }}>0 € aujourd&apos;hui · carte bancaire demandée, rien prélevé pendant 30 jours</p>
      </div>
    </div>
  );
}
