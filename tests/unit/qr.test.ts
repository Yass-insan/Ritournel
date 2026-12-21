import { describe, expect, it } from "vitest";
import { QR_WINDOW_SECONDS, makeRotatingCode, makeWalletCode, verifyCode } from "@/lib/qr";

const SECRET = "secret-de-test-suffisamment-long-0123456789";
const CARD = "3f2b8c1e-9a4d-4e2b-8f1a-0c9d8e7f6a5b";

describe("QR code anti-fraude", () => {
  it("valide un code tout juste généré", () => {
    const { code } = makeRotatingCode(SECRET, CARD);
    expect(verifyCode(SECRET, code)).toEqual({ ok: true, cardId: CARD, kind: "qr" });
  });

  it("accepte un code de la minute précédente mais refuse une capture plus ancienne", () => {
    const t = Date.now();
    const { code } = makeRotatingCode(SECRET, CARD, t);
    expect(verifyCode(SECRET, code, t + 50_000).ok).toBe(true);
    expect(verifyCode(SECRET, code, t + 4 * QR_WINDOW_SECONDS * 1000)).toEqual({ ok: false, reason: "expired" });
  });

  it("refuse un code signé avec un autre secret ou modifié", () => {
    const { code } = makeRotatingCode("autre-secret", CARD);
    expect(verifyCode(SECRET, code)).toEqual({ ok: false, reason: "signature" });
    const good = makeRotatingCode(SECRET, CARD).code.split(".");
    const other = makeRotatingCode(SECRET, "11111111-2222-4333-8444-555555555555").code.split(".");
    expect(verifyCode(SECRET, [good[0], other[1], good[2], good[3]].join(".")).ok).toBe(false);
  });

  it("refuse les fenêtres dans le futur", () => {
    const t = Date.now();
    const { code } = makeRotatingCode(SECRET, CARD, t + 10 * QR_WINDOW_SECONDS * 1000);
    expect(verifyCode(SECRET, code, t)).toEqual({ ok: false, reason: "expired" });
  });

  it("valide le code fixe des cartes Wallet", () => {
    expect(verifyCode(SECRET, makeWalletCode(SECRET, CARD))).toEqual({ ok: true, cardId: CARD, kind: "wallet" });
    expect(verifyCode(SECRET, makeWalletCode("x", CARD)).ok).toBe(false);
  });

  it("rejette les contenus quelconques", () => {
    for (const s of ["", "bonjour", "RITOURNEL:C1042", "R1.a.b.c", "R1W..x", "https://exemple.fr"]) expect(verifyCode(SECRET, s).ok).toBe(false);
  });
});
