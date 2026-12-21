"use client";
import { useActionState, useState } from "react";
import { Pass } from "@/components/Pass";
import { Feedback, Submit } from "@/components/Submit";
import { MECHANICS, type Mechanic } from "@/lib/program";
import type { Shop } from "@/lib/types";
import { saveCard } from "./actions";

export function CardEditor({ shop }: { shop: Shop }) {
  const [state, action] = useActionState(saveCard, undefined);
  const [s, set] = useState({ ...shop, min_amount: shop.min_amount_cents / 100 });
  const f = (k: keyof typeof s) => ({
    name: k, value: String(s[k] ?? ""),
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => set({ ...s, [k]: ["goal", "cashback_percent", "min_interval_minutes", "min_amount"].includes(k) ? Number(e.target.value) : e.target.value }),
  });
  const demo = { stamps: Math.floor(s.goal * 0.6), points: Math.floor(s.goal * 0.6), cashback_cents: 640, sessions_left: Math.ceil(s.goal * 0.6), visits: 6, rewards_redeemed: 1 };

  return (
    <div className="grid2" style={{ alignItems: "start" }}>
      <form action={action} className="card stack">
        <label className="f">Nom affiché<input {...f("name")} required maxLength={80} /></label>
        <label className="f">Adresse<input {...f("address")} maxLength={200} /></label>
        <label className="f">Type de programme
          <select {...f("mechanic")}>{MECHANICS.map((m) => <option key={m.k} value={m.k}>{m.label} · {m.hint}</option>)}</select>
        </label>
        <div className="grid4">
          <label className="f">{({ stamps: "Nombre de tampons", points: "Points pour la récompense", cashback: "Objectif (non utilisé)", sub: "Séances par carte" } as Record<Mechanic, string>)[s.mechanic]}<input type="number" min={1} max={1000} {...f("goal")} /></label>
          {s.mechanic === "cashback" ? <label className="f">% reversé<input type="number" step="0.5" min={0} max={50} {...f("cashback_percent")} /></label> : <input type="hidden" {...f("cashback_percent")} />}
          <label className="f">Achat minimum (€)<input type="number" step="0.5" min={0} {...f("min_amount")} /></label>
        </div>
        <label className="f">Récompense<input {...f("reward")} required maxLength={120} /></label>
        <label className="f">Cadeau de bienvenue<input {...f("welcome_gift")} maxLength={120} /></label>
        <label className="f">Délai minimum entre deux passages (minutes, anti-fraude)<input type="number" min={0} max={1440} {...f("min_interval_minutes")} /></label>
        <div className="grid4">
          <label className="f">Fond<input type="color" {...f("color_bg")} /></label>
          <label className="f">Texte<input type="color" {...f("color_fg")} /></label>
          <label className="f">Accent<input type="color" {...f("color_accent")} /></label>
        </div>
        <Feedback state={state} />
        <Submit className="btn primary">Enregistrer</Submit>
      </form>
      <div style={{ position: "sticky", top: 24, display: "grid", justifyItems: "center", gap: 10 }}>
        <Pass shop={s} card={demo} holder="Camille" />
        <p className="xs mute">Aperçu avec un client fictif</p>
      </div>
    </div>
  );
}
