import { describe, expect, it } from "vitest";
import { formatPhone, normalizePhone } from "@/lib/phone";
import { slugify } from "@/lib/slug";
import { customerStatus, headline, rewardReady, statusLine, visitError } from "@/lib/program";
import { yearlySavingPercent, yearlyTotal } from "@/lib/pricing";

describe("téléphones", () => {
  it("normalise les formats français courants", () => {
    for (const s of ["06 12 34 56 78", "06.12.34.56.78", "0612345678", "+33 6 12 34 56 78", "0033612345678", "+33 (0)6 12 34 56 78"]) expect(normalizePhone(s)).toBe("+33612345678");
  });
  it("refuse les numéros invalides", () => {
    for (const s of ["", "12", "06 12", "abcdef", "+0612345678"]) expect(normalizePhone(s)).toBeNull();
  });
  it("affiche au format français", () => expect(formatPhone("+33612345678")).toBe("06 12 34 56 78"));
});

describe("adresses des commerces", () => {
  it("transforme un nom en adresse", () => {
    expect(slugify("Boulangerie Lune !")).toBe("boulangerie-lune");
    expect(slugify("Café de l'Étoile")).toBe("cafe-de-l-etoile");
  });
});

describe("programme de fidélité", () => {
  const stamps = { mechanic: "stamps" as const, goal: 10, reward: "Un croissant", cashback_percent: 5 };
  const card = { stamps: 8, points: 0, cashback_cents: 0, sessions_left: 0 };
  it("annonce le nombre de tampons restants", () => {
    expect(statusLine(stamps, card)).toBe("Encore 2 tampons avant : Un croissant");
    expect(statusLine(stamps, { ...card, stamps: 9 })).toBe("Encore 1 tampon avant : Un croissant");
    expect(rewardReady(stamps, { ...card, stamps: 10 })).toBe(true);
    expect(headline(stamps, card)).toEqual({ value: "8/10", label: "Tampons" });
  });
  it("affiche la cagnotte en euros", () => {
    expect(headline({ ...stamps, mechanic: "cashback" }, { ...card, cashback_cents: 1250 }).value).toMatch(/12,50/);
  });
  it("traduit les erreurs de caisse", () => {
    expect(visitError("too_soon")).toMatch(/vient déjà/);
    expect(visitError(undefined)).toMatch(/erreur/);
  });
  it("classe les clients selon leur dernière visite", () => {
    const now = Date.parse("2026-12-21T12:00:00Z");
    const ago = (d: number) => new Date(now - d * 86400000).toISOString();
    expect(customerStatus(1, ago(2), ago(2), now).label).toBe("Nouveau");
    expect(customerStatus(5, ago(30), ago(90), now).label).toBe("Sur le départ");
    expect(customerStatus(5, ago(60), ago(90), now).label).toBe("Perdu");
    expect(customerStatus(12, ago(3), ago(90), now).label).toBe("Fidèle");
  });
});

describe("tarifs", () => {
  it("respecte les prix demandés", () => {
    expect(yearlyTotal()).toBe(119.88);
    expect(yearlySavingPercent()).toBe(33);
  });
});
