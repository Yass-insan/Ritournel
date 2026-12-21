"use client";
import { useActionState, useRef, useState } from "react";
import { staffLogin } from "./actions";

export function PinPad({ team }: { team: { id: string; name: string; role_label: string }[] }) {
  const [who, setWho] = useState<string | null>(null);
  const [pin, setPin] = useState("");
  const [state, action, pending] = useActionState(staffLogin, undefined);
  const formRef = useRef<HTMLFormElement>(null);

  if (!who)
    return (
      <div className="grid2">
        {team.map((s) => <button key={s.id} className="btn big" style={{ flexDirection: "column", height: 90 }} onClick={() => setWho(s.id)}><b>{s.name}</b><span className="xs mute">{s.role_label}</span></button>)}
      </div>
    );

  const press = (k: string) => {
    const next = k === "del" ? pin.slice(0, -1) : (pin + k).slice(0, 4);
    setPin(next);
    if (next.length === 4) setTimeout(() => { formRef.current?.requestSubmit(); setPin(""); }, 120);
  };
  const name = team.find((t) => t.id === who)?.name;
  return (
    <form ref={formRef} action={action} className="stack" style={{ textAlign: "center" }}>
      <input type="hidden" name="staff" value={who} />
      <input type="hidden" name="pin" value={pin} />
      <p>Bonjour <b>{name}</b> · <button type="button" className="link" onClick={() => { setWho(null); setPin(""); }}>changer</button></p>
      <div className="pindots" aria-label={`${pin.length} chiffres sur 4`}>{[0, 1, 2, 3].map((i) => <i key={i} className={i < pin.length ? "on" : ""} />)}</div>
      {state?.error && <p className="err" role="alert">{state.error}</p>}
      <div className="pin">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((n) => <button key={n} type="button" disabled={pending} onClick={() => press(n)}>{n}</button>)}
        <span />
        <button type="button" disabled={pending} onClick={() => press("0")}>0</button>
        <button type="button" disabled={pending} onClick={() => press("del")} aria-label="Effacer">⌫</button>
      </div>
    </form>
  );
}
