import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * QR code anti-fraude des cartes.
 *
 * Carte web : le QR change toutes les 30 s.  Format : R1.<carte>.<fenêtre>.<signature>
 * Carte Wallet : le code ne peut pas changer.   Format : R1W.<carte>.<signature>
 *
 * La signature est un HMAC-SHA256 tronqué, calculé avec un secret serveur. Une capture
 * d'écran du QR web devient inutilisable après une minute ; le code Wallet est protégé
 * par l'intervalle minimum entre deux passages et les alertes anti-fraude.
 */
export const QR_WINDOW_SECONDS = 30;
/** Nombre de fenêtres passées encore acceptées (tolérance d'horloge et de lecture). */
export const QR_GRACE_WINDOWS = 2;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

const compact = (uuid: string) => Buffer.from(uuid.replace(/-/g, ""), "hex").toString("base64url");
const expand = (s: string) => {
  const hex = Buffer.from(s, "base64url").toString("hex");
  if (hex.length !== 32) return null;
  const u = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  return UUID.test(u) ? u : null;
};

function sign(secret: string, payload: string) {
  return createHmac("sha256", secret).update(payload).digest().subarray(0, 12).toString("base64url");
}

function same(a: string, b: string) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export const windowAt = (ms: number) => Math.floor(ms / 1000 / QR_WINDOW_SECONDS);

export function makeRotatingCode(secret: string, cardId: string, now = Date.now()) {
  const id = compact(cardId), w = windowAt(now);
  return { code: `R1.${id}.${w}.${sign(secret, `R1|${id}|${w}`)}`, expiresAt: (w + 1) * QR_WINDOW_SECONDS * 1000 };
}

export function makeWalletCode(secret: string, cardId: string) {
  const id = compact(cardId);
  return `R1W.${id}.${sign(secret, `R1W|${id}`)}`;
}

export type QrResult =
  | { ok: true; cardId: string; kind: "qr" | "wallet" }
  | { ok: false; reason: "format" | "signature" | "expired" };

export function verifyCode(secret: string, raw: string, now = Date.now()): QrResult {
  const parts = raw.trim().split(".");
  if (parts[0] === "R1" && parts.length === 4) {
    const [, id, ws, sig] = parts;
    const cardId = expand(id), w = Number(ws);
    if (!cardId || !Number.isInteger(w)) return { ok: false, reason: "format" };
    if (!same(sig, sign(secret, `R1|${id}|${w}`))) return { ok: false, reason: "signature" };
    const cur = windowAt(now);
    if (w > cur + 1 || w < cur - QR_GRACE_WINDOWS) return { ok: false, reason: "expired" };
    return { ok: true, cardId, kind: "qr" };
  }
  if (parts[0] === "R1W" && parts.length === 3) {
    const [, id, sig] = parts;
    const cardId = expand(id);
    if (!cardId) return { ok: false, reason: "format" };
    if (!same(sig, sign(secret, `R1W|${id}`))) return { ok: false, reason: "signature" };
    return { ok: true, cardId, kind: "wallet" };
  }
  return { ok: false, reason: "format" };
}
