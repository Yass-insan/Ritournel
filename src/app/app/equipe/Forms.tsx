"use client";
import { useActionState, useState } from "react";
import { Feedback, Submit } from "@/components/Submit";
import { addStaff, resetPin } from "./actions";

export function AddStaffForm() {
  const [state, action] = useActionState(addStaff, undefined);
  return (
    <form action={action} className="stack" style={{ borderTop: "1px solid var(--line)", paddingTop: 16 }}>
      <div className="grid4">
        <label className="f">Prénom<input name="name" required maxLength={40} /></label>
        <label className="f">Rôle<input name="role_label" placeholder="Vendeur" maxLength={40} /></label>
        <label className="f">Code à 4 chiffres<input name="pin" inputMode="numeric" pattern="\d{4}" maxLength={4} required autoComplete="off" /></label>
      </div>
      <Feedback state={state} />
      <Submit className="btn primary">Ajouter l&apos;employé</Submit>
    </form>
  );
}

export function ResetPinForm({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(resetPin, undefined);
  if (!open) return <button className="btn" onClick={() => setOpen(true)}>Nouveau code</button>;
  return (
    <form action={action} className="row">
      <input type="hidden" name="id" value={id} />
      <input name="pin" inputMode="numeric" pattern="\d{4}" maxLength={4} required placeholder="0000" style={{ width: 90 }} autoComplete="off" />
      <Submit className="btn">OK</Submit>
      <Feedback state={state} />
    </form>
  );
}
