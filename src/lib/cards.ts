import "server-only";
import QRCode from "qrcode";
import { cookies } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";

const CARDS_COOKIE = "rt_cards";
const TOKEN = /^[0-9a-f]{48}$/;
export const isCardToken = (t: string) => TOKEN.test(t);

/** Cartes mémorisées sur cet appareil (cookie httpOnly avec les jetons secrets). */
export async function rememberedTokens(): Promise<string[]> {
  const raw = (await cookies()).get(CARDS_COOKIE)?.value ?? "";
  return raw.split(".").filter(isCardToken).slice(0, 30);
}

export async function rememberCard(token: string) {
  const list = [token, ...(await rememberedTokens()).filter((t) => t !== token)].slice(0, 30);
  (await cookies()).set(CARDS_COOKIE, list.join("."), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 2 * 365 * 86400,
  });
}

export async function loadCardByToken(token: string) {
  if (!isCardToken(token)) return null;
  const { data } = await createAdminClient()
    .from("cards")
    .select("id, stamps, points, cashback_cents, sessions_left, visits, rewards_redeemed, public_token, customers(name), shops(id, slug, name, logo_url, mechanic, goal, reward, welcome_gift, cashback_percent, color_bg, color_fg, color_accent, address, suspended)")
    .eq("public_token", token)
    .maybeSingle();
  return data as unknown as null | {
    id: string; stamps: number; points: number; cashback_cents: number; sessions_left: number; visits: number; rewards_redeemed: number; public_token: string;
    customers: { name: string };
    shops: { id: string; slug: string; name: string; logo_url: string | null; mechanic: "stamps" | "points" | "cashback" | "sub"; goal: number; reward: string; welcome_gift: string; cashback_percent: number; color_bg: string; color_fg: string; color_accent: string; address: string; suspended: boolean };
  };
}

export const qrSvg = (text: string) => QRCode.toString(text, { type: "svg", margin: 0, errorCorrectionLevel: "M", color: { dark: "#0b0b0f", light: "#ffffff" } });
