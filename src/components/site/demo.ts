import type { CardState, Mechanic } from "@/lib/program";

/** Commerces fictifs utilisés uniquement pour les illustrations du site vitrine. */
export type DemoShop = {
  name: string; mechanic: Mechanic; goal: number; reward: string; cashback_percent: number;
  logo_url: null; color_bg: string; color_fg: string; color_accent: string;
};

export const demoCard = (c: Partial<CardState> & { visits?: number }) => ({
  stamps: 0, points: 0, cashback_cents: 0, sessions_left: 0, visits: 0, rewards_redeemed: 0, ...c,
});

export const DEMO: { shop: DemoShop; card: ReturnType<typeof demoCard>; msg: string }[] = [
  {
    shop: { name: "Boulangerie Lune", mechanic: "stamps", goal: 10, reward: "Une viennoiserie offerte", cashback_percent: 0, logo_url: null, color_bg: "#2b1d14", color_fg: "#ffffff", color_accent: "#f2b544" },
    card: demoCard({ stamps: 9, visits: 9 }), msg: "Plus qu'un tampon avant votre viennoiserie offerte.",
  },
  {
    shop: { name: "Café Mira", mechanic: "stamps", goal: 8, reward: "Un café offert", cashback_percent: 0, logo_url: null, color_bg: "#f6efe3", color_fg: "#2a2118", color_accent: "#c9572b" },
    card: demoCard({ stamps: 5, visits: 5 }), msg: "Votre 8e café est offert. Il vous attend ce matin.",
  },
  {
    shop: { name: "Studio Ébène", mechanic: "points", goal: 300, reward: "Un soin offert", cashback_percent: 0, logo_url: null, color_bg: "#1a1a1a", color_fg: "#ffffff", color_accent: "#e6c27a" },
    card: demoCard({ points: 210, visits: 6 }), msg: "6 semaines déjà : votre coupe vous attend.",
  },
  {
    shop: { name: "Nonna Pizza", mechanic: "stamps", goal: 10, reward: "Une pizza offerte", cashback_percent: 0, logo_url: null, color_bg: "#b3261e", color_fg: "#ffffff", color_accent: "#ffd447" },
    card: demoCard({ stamps: 4, visits: 4 }), msg: "Mardi soir, tampons doublés. Envie d'une pizza ?",
  },
];

export const COLORS: [string, string, string][] = [
  ["#2b1d14", "#ffffff", "#f2b544"], ["#f6efe3", "#2a2118", "#c9572b"], ["#3b2417", "#ffffff", "#e8a46b"],
  ["#4a1d2a", "#ffffff", "#ff9fb2"], ["#0f3d33", "#ffffff", "#7cf5c4"], ["#0e1a33", "#ffffff", "#6ea8ff"],
  ["#2a1240", "#ffffff", "#d39bff"], ["#b3261e", "#ffffff", "#ffd447"], ["#1a1a1a", "#ffffff", "#e6c27a"],
  ["#0e1611", "#eef6f0", "#2bff88"], ["#f4f1ea", "#1b1b1b", "#e11d48"], ["#1d3a2f", "#ffffff", "#f5c04a"],
];
