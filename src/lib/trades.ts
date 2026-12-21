import type { Mechanic } from "./program";

/** Réglages proposés par métier à l'inscription (repris du prototype). */
export const TRADES: { k: string; label: string; mechanic: Mechanic; goal: number; reward: string; welcome: string; colors: [string, string, string] }[] = [
  { k: "boulangerie", label: "Boulangerie", mechanic: "stamps", goal: 10, reward: "Une viennoiserie offerte", welcome: "Un café offert", colors: ["#2b1d14", "#ffffff", "#f2b544"] },
  { k: "cafe", label: "Café", mechanic: "stamps", goal: 8, reward: "Un café offert", welcome: "-50 % sur votre premier café", colors: ["#3b2417", "#ffffff", "#e8a46b"] },
  { k: "coiffeur", label: "Coiffeur", mechanic: "points", goal: 300, reward: "Un soin offert", welcome: "Un diagnostic offert", colors: ["#111111", "#ffffff", "#e6c27a"] },
  { k: "restaurant", label: "Restaurant", mechanic: "cashback", goal: 10, reward: "5 % reversés sur votre cagnotte", welcome: "Un dessert offert", colors: ["#1d3a2f", "#ffffff", "#f5c04a"] },
  { k: "beaute", label: "Institut de beauté", mechanic: "points", goal: 400, reward: "Une manucure offerte", welcome: "-15 % sur le premier soin", colors: ["#3a1530", "#ffffff", "#f0abfc"] },
  { k: "pizzeria", label: "Pizzeria", mechanic: "stamps", goal: 10, reward: "Une pizza offerte", welcome: "Une boisson offerte", colors: ["#b3261e", "#ffffff", "#ffd447"] },
  { k: "barbier", label: "Barbier", mechanic: "stamps", goal: 6, reward: "Une coupe offerte", welcome: "Une taille de barbe offerte", colors: ["#14141a", "#ffffff", "#d9a441"] },
  { k: "fleuriste", label: "Fleuriste", mechanic: "points", goal: 200, reward: "Un bouquet offert", welcome: "Une fleur offerte", colors: ["#244d33", "#ffffff", "#ffb3c7"] },
  { k: "epicerie", label: "Épicerie", mechanic: "cashback", goal: 10, reward: "3 % reversés sur votre cagnotte", welcome: "Un produit local offert", colors: ["#2b5d56", "#ffffff", "#ffcf3f"] },
  { k: "sport", label: "Salle de sport", mechanic: "sub", goal: 10, reward: "Carte de 10 séances", welcome: "Une séance d'essai offerte", colors: ["#0e1a33", "#ffffff", "#38e0a5"] },
  { k: "autre", label: "Autre commerce", mechanic: "stamps", goal: 10, reward: "Une récompense offerte", welcome: "", colors: ["#0e1611", "#eef6f0", "#2bff88"] },
];

export const trade = (k: string) => TRADES.find((t) => t.k === k) ?? TRADES[TRADES.length - 1];
