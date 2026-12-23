"use client";
import { useActionState } from "react";
import { Feedback, Submit } from "@/components/Submit";
import { createPromo, extendTrial, giftMonth, saveNote, saveSettings } from "./actions";

export function TrialForm({ id }: { id: string }) {
  const [state, action] = useActionState(extendTrial, undefined);
  return (
    <form action={action} className="stack" style={{ gap: 8 }}>
      <input type="hidden" name="id" value={id} />
      <div className="row" style={{ gap: 8 }}>
        <select name="days" defaultValue="30" style={{ maxWidth: 160 }}>
          <option value="7">+7 jours</option><option value="14">+14 jours</option><option value="30">+30 jours</option><option value="90">+3 mois</option><option value="365">+1 an</option>
        </select>
        <Submit className="btn">Prolonger l&apos;essai</Submit>
      </div>
      <Feedback state={state} />
    </form>
  );
}

export function NoteForm({ id, note }: { id: string; note: string }) {
  const [state, action] = useActionState(saveNote, undefined);
  return (
    <form action={action} className="stack" style={{ gap: 8 }}>
      <input type="hidden" name="id" value={id} />
      <textarea name="note" defaultValue={note} rows={4} maxLength={4000} placeholder="Visible uniquement par les administrateurs : échanges, demandes, geste commercial…" />
      <Feedback state={state} />
      <Submit className="btn">Enregistrer la note</Submit>
    </form>
  );
}

export function PromoForm() {
  const [state, action] = useActionState(createPromo, undefined);
  return (
    <form action={action} className="card stack">
      <h3>Créer un code promo</h3>
      <div className="grid2">
        <label className="f">Code (ce que tape le commerçant)<input name="code" required maxLength={30} placeholder="LANCEMENT" defaultValue={state?.values?.code} style={{ textTransform: "uppercase" }} /></label>
        <label className="f">Réduction (%)<input name="percent" type="number" min={1} max={100} required defaultValue={state?.values?.percent ?? "20"} /></label>
        <label className="f">Durée
          <select name="duration" defaultValue={state?.values?.duration ?? "once"}>
            <option value="once">Sur le premier paiement</option><option value="repeating">Pendant plusieurs mois</option><option value="forever">Pour toujours</option>
          </select>
        </label>
        <label className="f">Nombre de mois (si « plusieurs mois »)<input name="months" type="number" min={1} max={36} defaultValue={state?.values?.months ?? "3"} /></label>
        <label className="f">Utilisations max (vide = illimité)<input name="max" type="number" min={1} defaultValue={state?.values?.max} /></label>
        <label className="f">Expire le (facultatif)<input name="expires" type="date" defaultValue={state?.values?.expires} /></label>
      </div>
      <Feedback state={state} />
      <Submit className="btn primary">Créer le code</Submit>
    </form>
  );
}

export function SettingsForm({ message, signupOpen }: { message: string; signupOpen: boolean }) {
  const [state, action] = useActionState(saveSettings, undefined);
  return (
    <form action={action} className="card stack">
      <h3>Bannière d&apos;information</h3>
      <p className="small mute">Affichée en haut du site, de l&apos;espace commerçant et des cartes clients. Laissez vide pour la masquer.</p>
      <textarea name="maintenance_message" defaultValue={message} rows={2} maxLength={300} placeholder="Maintenance prévue dimanche de 2 h à 3 h. Les cartes restent utilisables." />
      <h3 style={{ marginTop: 10 }}>Inscriptions</h3>
      <label className="check"><input type="checkbox" name="signup_open" defaultChecked={signupOpen} /> <span>Les nouveaux commerçants peuvent créer un compte</span></label>
      <Feedback state={state} />
      <Submit className="btn primary">Enregistrer et appliquer</Submit>
    </form>
  );
}

export function GiftForm({ id, compact }: { id: string; compact?: boolean }) {
  const [state, action] = useActionState(giftMonth, undefined);
  return (
    <form action={action} className="stack" style={{ gap: 6 }}>
      <input type="hidden" name="id" value={id} />
      <Submit className={compact ? "btn" : "btn primary"}>🎁 Offrir un mois</Submit>
      {compact ? (state?.ok || state?.error ? <span className={`xs ${state.error ? "err" : "okmsg"}`}>{state.error ?? state.ok}</span> : null) : <Feedback state={state} />}
    </form>
  );
}
