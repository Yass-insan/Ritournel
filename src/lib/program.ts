/** Règles d'affichage du programme de fidélité, partagées par la carte, la caisse et le tableau de bord. */
export type Mechanic = "stamps" | "points" | "cashback" | "sub";

export interface ProgramShop {
  mechanic: Mechanic;
  goal: number;
  reward: string;
  cashback_percent: number;
}

export interface CardState {
  stamps: number;
  points: number;
  cashback_cents: number;
  sessions_left: number;
}

export const MECHANICS: { k: Mechanic; label: string; hint: string }[] = [
  { k: "stamps", label: "Tampons", hint: "1 passage = 1 tampon" },
  { k: "points", label: "Points", hint: "1 € dépensé = 1 point" },
  { k: "cashback", label: "Cashback", hint: "Un pourcentage de chaque achat en cagnotte" },
  { k: "sub", label: "Abonnement", hint: "Un nombre de séances à décompter" },
];

export const eur = (cents: number) =>
  (cents / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" });

/** Progression vers la récompense, de 0 à 1. */
export function progress(shop: ProgramShop, c: CardState): number {
  switch (shop.mechanic) {
    case "stamps": return Math.min(1, c.stamps / shop.goal);
    case "points": return Math.min(1, c.points / shop.goal);
    case "cashback": return Math.min(1, c.cashback_cents / 1000);
    case "sub": return Math.min(1, c.sessions_left / shop.goal);
  }
}

/** La récompense peut-elle être utilisée maintenant ? */
export function rewardReady(shop: ProgramShop, c: CardState): boolean {
  switch (shop.mechanic) {
    case "stamps": return c.stamps >= shop.goal;
    case "points": return c.points >= shop.goal;
    case "cashback": return c.cashback_cents > 0;
    case "sub": return false;
  }
}

/** Phrase courte affichée sous la carte et en caisse. */
export function statusLine(shop: ProgramShop, c: CardState): string {
  switch (shop.mechanic) {
    case "stamps": {
      const left = shop.goal - c.stamps;
      return left <= 0 ? `Récompense disponible : ${shop.reward}` : `Encore ${left} tampon${left > 1 ? "s" : ""} avant : ${shop.reward}`;
    }
    case "points": {
      const left = shop.goal - c.points;
      return left <= 0 ? `Récompense disponible : ${shop.reward}` : `Encore ${left} point${left > 1 ? "s" : ""} avant : ${shop.reward}`;
    }
    case "cashback":
      return `Cagnotte : ${eur(c.cashback_cents)} (${shop.cashback_percent.toLocaleString("fr-FR")} % de chaque achat)`;
    case "sub":
      return c.sessions_left > 0 ? `${c.sessions_left} séance${c.sessions_left > 1 ? "s" : ""} restante${c.sessions_left > 1 ? "s" : ""}` : "Plus de séance : pensez à recharger";
  }
}

/** Valeur principale affichée en gros sur la carte. */
export function headline(shop: ProgramShop, c: CardState): { value: string; label: string } {
  switch (shop.mechanic) {
    case "stamps": return { value: `${Math.min(c.stamps, shop.goal)}/${shop.goal}`, label: "Tampons" };
    case "points": return { value: String(c.points), label: "Points" };
    case "cashback": return { value: eur(c.cashback_cents), label: "Cagnotte" };
    case "sub": return { value: String(c.sessions_left), label: "Séances" };
  }
}

/** Traduit les erreurs métier des fonctions SQL en messages pour l'écran de caisse. */
export function visitError(message: string | undefined): string {
  const m = message || "";
  if (m.includes("too_soon")) return "Cette carte vient déjà d'être utilisée. Attendez quelques minutes ou demandez au gérant de valider.";
  if (m.includes("below_minimum")) return "Le montant est inférieur au minimum d'achat du programme.";
  if (m.includes("card_not_found")) return "Cette carte n'appartient pas à votre commerce.";
  if (m.includes("shop_inactive")) return "Le programme est en pause : l'abonnement n'est pas actif.";
  if (m.includes("no_sessions")) return "Plus aucune séance sur cette carte. Rechargez-la d'abord.";
  if (m.includes("not_enough")) return "Pas encore assez pour la récompense.";
  if (m.includes("invalid_amount")) return "Montant invalide.";
  return "Une erreur est survenue. Réessayez.";
}

/** Statut d'un client selon son rythme de visite (repris du prototype). */
export function customerStatus(visits: number, lastVisit: string | null, createdAt: string, now = Date.now()): { label: string; tone: "" | "warn" | "bad" | "mute" } {
  const DAY = 86400000;
  const last = lastVisit ? new Date(lastVisit).getTime() : new Date(createdAt).getTime();
  const d = (now - last) / DAY;
  if (visits <= 1 && d < 14) return { label: "Nouveau", tone: "" };
  if (d > 45) return { label: "Perdu", tone: "bad" };
  if (d > 21) return { label: "Sur le départ", tone: "warn" };
  if (visits >= 8) return { label: "Fidèle", tone: "" };
  return { label: "Actif", tone: "" };
}
