/** Offres affichées. Les montants réels facturés viennent des prix Stripe configurés. */
export const PLAN_COMMERCE = {
  key: "commerce",
  name: "Commerce",
  monthly: 14.99,
  yearlyPerMonth: 9.99,
  trialDays: 30,
  features: [
    "Clients et cartes illimités",
    "Carte web installable, Apple Wallet et Google Wallet",
    "Caisse avec QR code anti-fraude",
    "Comptes employés avec code personnel",
    "Tableau de bord et statistiques",
  ],
} as const;

export const yearlyTotal = () => Math.round(PLAN_COMMERCE.yearlyPerMonth * 12 * 100) / 100;
export const yearlySavingPercent = () => Math.round((1 - PLAN_COMMERCE.yearlyPerMonth / PLAN_COMMERCE.monthly) * 100);
export const price = (n: number) => n.toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " €";
