"use client";
import { useActionState } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Logo } from "@/components/Logo";
import { Feedback, Submit } from "@/components/Submit";
import { verifyMfa } from "../actions";

function Form() {
  const next = useSearchParams().get("suite") || "/app";
  const [state, action] = useActionState(verifyMfa, undefined);
  return (
    <form action={action} className="card stack">
      <input type="hidden" name="next" value={next} />
      <label className="f">Code à 6 chiffres de votre application d&apos;authentification
        <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" required autoFocus />
      </label>
      <Feedback state={state} />
      <Submit>Valider</Submit>
    </form>
  );
}

export default function MfaPage() {
  return (
    <main className="narrow stack" style={{ paddingTop: 48, gap: 22 }}>
      <Logo />
      <h2>Double authentification</h2>
      <Suspense><Form /></Suspense>
    </main>
  );
}
