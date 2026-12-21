"use client";
import { useActionState } from "react";
import { Logo } from "@/components/Logo";
import { Feedback, Submit } from "@/components/Submit";
import { requestReset } from "./actions";

export default function ForgotPage() {
  const [state, action] = useActionState(requestReset, undefined);
  return (
    <main className="narrow stack" style={{ paddingTop: 48, gap: 22 }}>
      <Logo />
      <h2>Mot de passe oublié</h2>
      <form action={action} className="card stack">
        <label className="f">E-mail<input name="email" type="email" autoComplete="email" required /></label>
        <Feedback state={state} />
        <Submit>Recevoir un lien</Submit>
      </form>
    </main>
  );
}
