"use client";
import { useActionState } from "react";
import { Feedback, Submit } from "@/components/Submit";
import { signUp } from "./actions";

export function SignUpForm() {
  const [state, action] = useActionState(signUp, undefined);
  if (state?.ok) return <div className="card stack"><h3>Vérifiez votre boîte mail</h3><p className="mute">{state.ok}</p></div>;
  return (
    <form action={action} className="card stack">
      <label className="f">Votre nom<input name="full_name" autoComplete="name" required defaultValue={state?.values?.full_name} /></label>
      <label className="f">E-mail professionnel<input name="email" type="email" autoComplete="email" required defaultValue={state?.values?.email} /></label>
      <label className="f">Mot de passe (10 caractères minimum)<input name="password" type="password" autoComplete="new-password" minLength={10} required /></label>
      <label className="check"><input type="checkbox" name="cgu" required defaultChecked={state?.values?.cgu === "on"} /> <span>J&apos;accepte les <a href="/cgv" target="_blank">CGV</a> et la <a href="/confidentialite" target="_blank">politique de confidentialité</a>.</span></label>
      <Feedback state={state} />
      <Submit>Créer mon compte</Submit>
    </form>
  );
}
