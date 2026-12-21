"use client";
import { useActionState } from "react";
import { Feedback, Submit } from "@/components/Submit";
import { joinProgram } from "./actions";

export function JoinForm({ shopId }: { shopId: string }) {
  const [state, action] = useActionState(joinProgram, undefined);
  return (
    <form action={action} className="card stack">
      <input type="hidden" name="shop" value={shopId} />
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden style={{ position: "absolute", left: -9999 }} />
      <label className="f">Prénom<input name="name" autoComplete="given-name" required maxLength={80} /></label>
      <label className="f">Téléphone ou e-mail<input name="contact" autoComplete="tel" required maxLength={120} placeholder="06 12 34 56 78" /></label>
      <label className="f">Date d&apos;anniversaire (facultatif, pour un cadeau)<input name="birthday" type="date" /></label>
      <label className="check"><input type="checkbox" name="consent_sms" /> <span>J&apos;accepte de recevoir les offres de ce commerce par SMS (STOP à tout moment).</span></label>
      <label className="check"><input type="checkbox" name="consent_email" /> <span>J&apos;accepte de recevoir les offres de ce commerce par e-mail.</span></label>
      <label className="check"><input type="checkbox" name="rgpd" required /> <span>J&apos;ai lu la <a href="/confidentialite" target="_blank">politique de confidentialité</a>.</span></label>
      <Feedback state={state} />
      <Submit>Créer ma carte</Submit>
    </form>
  );
}
