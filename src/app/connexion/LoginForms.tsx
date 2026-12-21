"use client";
import { useActionState, useState } from "react";
import { Feedback, Submit } from "@/components/Submit";
import { sendMagicLink, signIn } from "./actions";

export function LoginForms({ next }: { next: string }) {
  const [mode, setMode] = useState<"password" | "magic">("password");
  const [pwState, pwAction] = useActionState(signIn, undefined);
  const [mlState, mlAction] = useActionState(sendMagicLink, undefined);

  if (mode === "magic")
    return (
      <form action={mlAction} className="stack">
        <input type="hidden" name="next" value={next} />
        <label className="f">E-mail<input name="email" type="email" autoComplete="email" required /></label>
        <Feedback state={mlState} />
        <Submit>Recevoir un lien de connexion</Submit>
        <button type="button" className="link small" onClick={() => setMode("password")}>Utiliser mon mot de passe</button>
      </form>
    );

  return (
    <form action={pwAction} className="stack">
      <input type="hidden" name="next" value={next} />
      <label className="f">E-mail<input name="email" type="email" autoComplete="email" required defaultValue={pwState?.values?.email} /></label>
      <label className="f">Mot de passe<input name="password" type="password" autoComplete="current-password" required /></label>
      <Feedback state={pwState} />
      <Submit>Se connecter</Submit>
      <div className="row between small">
        <button type="button" className="link" onClick={() => setMode("magic")}>Recevoir un lien par e-mail</button>
        <a href="/mot-de-passe-oublie" className="mute">Mot de passe oublié ?</a>
      </div>
    </form>
  );
}
