"use client";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { eur } from "@/lib/program";
import { openCard, recordVisit, redeemReward, scanCode, searchCustomers, type CardView, type RegisterResult } from "@/lib/register";

/** Écran de caisse : scan de la carte, saisie du montant, validation du passage. */
export function Register({ askAmount }: { askAmount: boolean }) {
  const [card, setCard] = useState<CardView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [canForce, setCanForce] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [camera, setCamera] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ id: string; name: string; contact: string }[]>([]);
  const [pending, start] = useTransition();
  const typed = useRef<HTMLInputElement>(null);

  const apply = useCallback((r: RegisterResult) => {
    if (r.ok) { setCard(r.card); setError(null); setMessage(r.message ?? null); setCanForce(false); }
    else { setError(r.error); setCanForce(!!r.canForce); setMessage(null); }
  }, []);

  const onCode = useCallback((raw: string) => {
    setCamera(false);
    start(async () => { apply(await scanCode(raw)); setAmount(""); setResults([]); setQuery(""); });
  }, [apply]);

  const reset = () => { setCard(null); setError(null); setMessage(null); setAmount(""); setCanForce(false); typed.current?.focus(); };

  // recherche manuelle
  useEffect(() => {
    if (query.trim().length < 2) return;
    const t = setTimeout(async () => setResults(await searchCustomers(query)), 250);
    return () => clearTimeout(t);
  }, [query]);

  if (card) {
    const needsAmount = askAmount && (card.mechanic === "points" || card.mechanic === "cashback");
    return (
      <div className="stack" style={{ maxWidth: 520 }}>
        <div className={`result ${message ? "good" : ""} stack`}>
          <div className="row between">
            <div><h3>{card.name}</h3><p className="small mute">{card.contact}</p></div>
            <span className={`tag ${card.source === "manual" ? "warn" : ""}`}>{card.source === "qr" ? "QR vérifié" : card.source === "wallet" ? "Carte Wallet" : "Saisie manuelle"}</span>
          </div>
          <p style={{ fontWeight: 600 }}>{card.status}</p>
          <p className="small mute">{card.visits} visite{card.visits > 1 ? "s" : ""}{card.lastVisit ? ` · dernière le ${new Date(card.lastVisit).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : ""}</p>
          {message && <p className="okmsg" role="status">✓ {message}</p>}
          {error && <p className="err" role="alert">{error}</p>}
          {!message && (
            <form className="stack" onSubmit={(e) => { e.preventDefault(); start(async () => apply(await recordVisit(card.ticket, amount))); }}>
              {(needsAmount || askAmount) && (
                <label className="f">Montant du ticket (€){needsAmount ? "" : " · facultatif"}
                  <input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} required={needsAmount} placeholder="12,50" autoFocus />
                </label>
              )}
              <button className="btn primary big block" disabled={pending}>
                {card.mechanic === "stamps" ? "Ajouter un tampon" : card.mechanic === "sub" ? "Décompter une séance" : "Valider le passage"}
              </button>
              {canForce && <button type="button" className="btn block" disabled={pending} onClick={() => start(async () => apply(await recordVisit(card.ticket, amount, true)))}>Valider quand même (gérant)</button>}
            </form>
          )}
          {card.rewardReady && (
            <button className="btn block" disabled={pending} onClick={() => start(async () => apply(await redeemReward(card.ticket, card.mechanic === "cashback" ? amount : undefined)))}>
              🎁 {card.mechanic === "cashback" ? `Utiliser la cagnotte (${eur(card.cashback_cents)})` : `Offrir : ${card.reward}`}
            </button>
          )}
          {card.mechanic === "sub" && <button className="btn block" disabled={pending} onClick={() => start(async () => apply(await redeemReward(card.ticket)))}>Recharger {card.goal} séances</button>}
        </div>
        <button className="btn big" onClick={reset}>Client suivant</button>
      </div>
    );
  }

  return (
    <div className="stack" style={{ maxWidth: 520 }}>
      {camera ? <Scanner onCode={onCode} onClose={() => setCamera(false)} /> : (
        <button className="btn primary big block" onClick={() => { setError(null); setCamera(true); }}>📷 Scanner la carte du client</button>
      )}
      {error && <p className="err" role="alert">{error}</p>}
      <form onSubmit={(e) => { e.preventDefault(); if (typed.current?.value) { onCode(typed.current.value); typed.current.value = ""; } }}>
        <label className="f">Douchette ou code de la carte
          <input ref={typed} autoComplete="off" placeholder="Scannez avec la douchette…" />
        </label>
      </form>
      <label className="f">Retrouver un client (téléphone ou nom)
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="06 12 34 56 78" />
      </label>
      {query.trim().length >= 2 && results.length > 0 && (
        <div className="stack" style={{ gap: 6 }}>
          {results.map((r) => (
            <button key={r.id} className="btn" style={{ justifyContent: "space-between" }} onClick={() => start(async () => { apply(await openCard(r.id)); setResults([]); setQuery(""); })}>
              <span>{r.name}</span><span className="mute small">{r.contact}</span>
            </button>
          ))}
        </div>
      )}
      {pending && <p className="mute small">Vérification…</p>}
    </div>
  );
}

function Scanner({ onCode, onClose }: { onCode: (s: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    let stop: (() => void) | undefined;
    let done = false;
    (async () => {
      try {
        const { BrowserQRCodeReader } = await import("@zxing/browser");
        const reader = new BrowserQRCodeReader();
        const controls = await reader.decodeFromConstraints({ video: { facingMode: "environment" } }, video.current!, (res) => {
          if (res && !done) { done = true; controls.stop(); onCode(res.getText()); }
        });
        stop = () => controls.stop();
      } catch {
        setErr("Impossible d'accéder à la caméra. Autorisez-la dans les réglages du navigateur, ou utilisez la recherche.");
      }
    })();
    return () => stop?.();
  }, [onCode]);
  return (
    <div className="stack">
      <div className="scanner"><video ref={video} muted playsInline /><div className="frame" /></div>
      {err && <p className="err">{err}</p>}
      <button className="btn" onClick={onClose}>Fermer la caméra</button>
    </div>
  );
}
