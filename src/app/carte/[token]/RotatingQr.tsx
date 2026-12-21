"use client";
import { useEffect, useState } from "react";

/** Affiche le QR code de la carte et le renouvelle avant son expiration. */
export function RotatingQr({ token, initialSvg, initialExpiresAt, label }: { token: string; initialSvg: string; initialExpiresAt: number; label: string }) {
  const [svg, setSvg] = useState(initialSvg);
  const [expiresAt, setExpiresAt] = useState(initialExpiresAt);
  const [skew, setSkew] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const wait = Math.max(500, expiresAt - (Date.now() + skew) - 1500);
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/carte/${token}/qr`, { cache: "no-store" });
        if (!r.ok) throw new Error();
        const j = await r.json();
        setSvg(j.svg); setExpiresAt(j.expiresAt); setSkew(j.serverNow - Date.now()); setOffline(false);
      } catch {
        setOffline(true); setExpiresAt(Date.now() + skew + 6500);
      }
    }, wait);
    return () => clearTimeout(t);
  }, [expiresAt, skew, token]);

  const left = Math.max(0, Math.min(30, (expiresAt - (now + skew)) / 1000));
  return (
    <div className="qrz">
      <div className="qr" dangerouslySetInnerHTML={{ __html: svg }} role="img" aria-label="QR code de votre carte" />
      <div className="qrtimer" aria-hidden><i style={{ width: `${(left / 30) * 100}%` }} /></div>
      <div className="cid">{offline ? "Connexion perdue : le code sera renouvelé dès le retour du réseau." : label}</div>
    </div>
  );
}
