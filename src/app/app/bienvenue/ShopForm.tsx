"use client";
import { useActionState } from "react";
import { Feedback, Submit } from "@/components/Submit";
import { TRADES } from "@/lib/trades";
import { PLAN_COMMERCE, price } from "@/lib/pricing";
import { createShop } from "./actions";

export function ShopForm() {
  const [state, action] = useActionState(createShop, undefined);
  return (
    <form action={action} className="card stack">
      <label className="f">Nom du commerce<input name="name" required maxLength={80} defaultValue={state?.values?.name} placeholder="Boulangerie Lune" /></label>
      <label className="f">Métier
        <select name="trade" key={state?.values?.trade} defaultValue={state?.values?.trade || "boulangerie"}>{TRADES.map((t) => <option key={t.k} value={t.k}>{t.label}</option>)}</select>
      </label>
      <label className="f">Adresse<input name="address" maxLength={200} defaultValue={state?.values?.address} placeholder="12 rue des Tanneurs, Lyon" /></label>
      <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, gap: 8 }}>
        <legend className="small" style={{ fontWeight: 600, marginBottom: 6 }}>Après le mois offert</legend>
        <label className="check"><input type="radio" name="interval" value="year" defaultChecked={state?.values?.interval !== "month"} /> <span>{price(PLAN_COMMERCE.yearlyPerMonth)} / mois, payé à l&apos;année</span></label>
        <label className="check"><input type="radio" name="interval" value="month" defaultChecked={state?.values?.interval === "month"} /> <span>{price(PLAN_COMMERCE.monthly)} / mois, sans engagement</span></label>
      </fieldset>
      <Feedback state={state} />
      <Submit>Créer ma carte</Submit>
    </form>
  );
}
