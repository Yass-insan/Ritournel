"use client";
import { useActionState, useState } from "react";
import { Feedback, Submit } from "@/components/Submit";
import { changePassword, confirmTotp, enrollTotp } from "./actions";

export function PasswordForm() {
  const [state, action] = useActionState(changePassword, undefined);
  return (
    <form action={action} className="stack">
      <label className="f">Nouveau mot de passe<input name="password" type="password" autoComplete="new-password" minLength={10} required /></label>
      <Feedback state={state} />
      <Submit className="btn">Changer le mot de passe</Submit>
    </form>
  );
}

export function MfaSetup() {
  const [enroll, setEnroll] = useState<{ factorId: string; qr: string; secret: string } | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [state, action] = useActionState(confirmTotp, undefined);
  if (state?.ok) return <p className="okmsg">{state.ok}</p>;
  if (!enroll)
    return (
      <div className="stack">
        <p className="small mute">Protégez votre compte avec un code à 6 chiffres généré par une application (Google Authenticator, 1Password…).</p>
        {err && <p className="err">{err}</p>}
        <button className="btn" onClick={async () => { const r = await enrollTotp(); if ("error" in r) setErr(r.error); else setEnroll(r); }}>Activer</button>
      </div>
    );
  return (
    <form action={action} className="stack">
      <input type="hidden" name="factorId" value={enroll.factorId} />
      <p className="small">Scannez ce QR code avec votre application, puis tapez le code affiché.</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={enroll.qr} alt="QR code de double authentification" width={180} height={180} style={{ background: "#fff", borderRadius: 12, padding: 8 }} />
      <p className="xs mute">Clé manuelle : <code>{enroll.secret}</code></p>
      <label className="f">Code<input name="code" inputMode="numeric" autoComplete="one-time-code" required /></label>
      <Feedback state={state} />
      <Submit className="btn primary">Confirmer</Submit>
    </form>
  );
}
