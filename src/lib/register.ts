"use server";
/**
 * Actions de la caisse, partagées par l'écran du gérant (/app/caisse) et la tablette
 * des employés (/caisse). Chaque action identifie d'abord qui agit, puis n'opère que
 * sur le commerce de cette personne.
 */
import { SignJWT, jwtVerify } from "jose";
import { z } from "zod";
import { getCurrentShop, getUser } from "@/lib/auth";
import { getStaffSession } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { verifyCode } from "@/lib/qr";
import { normalizePhone, formatPhone } from "@/lib/phone";
import { rewardReady, statusLine, visitError, type Mechanic } from "@/lib/program";

interface Actor { shopId: string; userId: string | null; staffId: string | null; deviceId: string | null; canForce: boolean }

async function actor(): Promise<Actor | null> {
  const staff = await getStaffSession();
  if (staff) {
    const db = createAdminClient();
    const [{ data: s }, { data: d }] = await Promise.all([
      db.from("staff").select("active").eq("id", staff.staffId).eq("shop_id", staff.shopId).maybeSingle(),
      db.from("devices").select("revoked_at").eq("id", staff.deviceId).eq("shop_id", staff.shopId).maybeSingle(),
    ]);
    if (s?.active && d && !d.revoked_at) return { shopId: staff.shopId, userId: null, staffId: staff.staffId, deviceId: staff.deviceId, canForce: false };
  }
  const user = await getUser();
  if (user) {
    const cur = await getCurrentShop();
    if (cur) return { shopId: cur.shop.id, userId: user.id, staffId: null, deviceId: null, canForce: true };
  }
  return null;
}

const key = () => new TextEncoder().encode(env.sessionSecret);
async function ticket(shopId: string, cardId: string, source: "qr" | "wallet" | "manual") {
  return new SignJWT({ shopId, cardId, source }).setProtectedHeader({ alg: "HS256" }).setAudience("ticket").setExpirationTime("5m").sign(key());
}
async function readTicket(t: string, shopId: string) {
  try {
    const { payload } = await jwtVerify(t, key(), { audience: "ticket", algorithms: ["HS256"] });
    return payload.shopId === shopId ? (payload as unknown as { cardId: string; source: "qr" | "wallet" | "manual" }) : null;
  } catch {
    return null;
  }
}

export interface CardView {
  ticket: string;
  name: string;
  contact: string;
  mechanic: Mechanic;
  status: string;
  rewardReady: boolean;
  reward: string;
  stamps: number; goal: number; points: number; cashback_cents: number; sessions_left: number; visits: number;
  lastVisit: string | null;
  source: "qr" | "wallet" | "manual";
}
export type RegisterResult = { ok: true; card: CardView; message?: string } | { ok: false; error: string; canForce?: boolean };

async function view(shopId: string, cardId: string, source: CardView["source"]): Promise<CardView | null> {
  const db = createAdminClient();
  const { data } = await db.from("cards")
    .select("id, stamps, points, cashback_cents, sessions_left, visits, last_visit_at, customers(name, phone, email), shops(mechanic, goal, reward, cashback_percent)")
    .eq("id", cardId).eq("shop_id", shopId).maybeSingle();
  if (!data) return null;
  const c = data as unknown as { stamps: number; points: number; cashback_cents: number; sessions_left: number; visits: number; last_visit_at: string | null; customers: { name: string; phone: string | null; email: string | null }; shops: { mechanic: Mechanic; goal: number; reward: string; cashback_percent: number } };
  return {
    ticket: await ticket(shopId, cardId, source),
    name: c.customers.name,
    contact: formatPhone(c.customers.phone) || c.customers.email || "",
    mechanic: c.shops.mechanic,
    status: statusLine(c.shops, c),
    rewardReady: rewardReady(c.shops, c),
    reward: c.shops.reward,
    stamps: c.stamps, goal: c.shops.goal, points: c.points, cashback_cents: c.cashback_cents, sessions_left: c.sessions_left, visits: c.visits,
    lastVisit: c.last_visit_at,
    source,
  };
}

/** Lecture d'un QR code de carte (caméra ou douchette). */
export async function scanCode(raw: string): Promise<RegisterResult> {
  const a = await actor();
  if (!a) return { ok: false, error: "Session expirée. Reconnectez-vous." };
  const r = verifyCode(env.qrSecret, String(raw).slice(0, 200));
  if (!r.ok) {
    if (r.reason === "expired") return { ok: false, error: "Ce QR code a expiré. Demandez au client de rouvrir sa carte." };
    return { ok: false, error: "QR code non reconnu. Ce n'est pas une carte Ritournel valide." };
  }
  const card = await view(a.shopId, r.cardId, r.kind);
  if (!card) return { ok: false, error: "Cette carte n'appartient pas à votre commerce." };
  return { ok: true, card };
}

/** Recherche manuelle d'un client (téléphone, e-mail ou nom). */
export async function searchCustomers(q: string): Promise<{ id: string; name: string; contact: string }[]> {
  const a = await actor();
  if (!a) return [];
  const query = String(q).trim().slice(0, 80);
  if (query.length < 2) return [];
  const db = createAdminClient();
  const phone = normalizePhone(query);
  let req = db.from("customers").select("id, name, phone, email, cards(id)").eq("shop_id", a.shopId).limit(8);
  if (phone) req = req.eq("phone", phone);
  else if (query.includes("@")) req = req.ilike("email", query.replace(/[%_]/g, ""));
  else req = req.ilike("name", `%${query.replace(/[%_]/g, "")}%`);
  const { data } = await req;
  return ((data ?? []) as unknown as { name: string; phone: string | null; email: string | null; cards: { id: string } | { id: string }[] }[])
    .map((c) => ({ id: Array.isArray(c.cards) ? c.cards[0]?.id : c.cards?.id, name: c.name, contact: formatPhone(c.phone) || c.email || "" }))
    .filter((c) => c.id);
}

export async function openCard(cardId: string): Promise<RegisterResult> {
  const a = await actor();
  if (!a) return { ok: false, error: "Session expirée. Reconnectez-vous." };
  if (!z.uuid().safeParse(cardId).success) return { ok: false, error: "Carte introuvable." };
  const card = await view(a.shopId, cardId, "manual");
  return card ? { ok: true, card } : { ok: false, error: "Carte introuvable." };
}

/** Valide un passage : tampon, points, cashback ou séance. */
export async function recordVisit(t: string, amountEuros: string, force = false): Promise<RegisterResult> {
  const a = await actor();
  if (!a) return { ok: false, error: "Session expirée. Reconnectez-vous." };
  const tk = await readTicket(t, a.shopId);
  if (!tk) return { ok: false, error: "Scan trop ancien. Scannez à nouveau la carte." };
  const amount = amountEuros?.trim() ? Math.round(Number(amountEuros.replace(",", ".")) * 100) : null;
  if (amount !== null && (!Number.isFinite(amount) || amount < 0 || amount > 1000000)) return { ok: false, error: "Montant invalide." };
  const { error } = await createAdminClient().rpc("record_visit", {
    p_shop: a.shopId, p_card: tk.cardId, p_amount_cents: amount, p_source: tk.source,
    p_staff: a.staffId, p_device: a.deviceId, p_actor: a.userId, p_force: force && a.canForce,
  });
  if (error) return { ok: false, error: visitError(error.message), canForce: a.canForce && error.message.includes("too_soon") };
  const card = await view(a.shopId, tk.cardId, tk.source);
  return { ok: true, card: card!, message: "Passage enregistré." };
}

/** Utilise la récompense (ou la cagnotte, ou recharge l'abonnement). */
export async function redeemReward(t: string, amountEuros?: string): Promise<RegisterResult> {
  const a = await actor();
  if (!a) return { ok: false, error: "Session expirée. Reconnectez-vous." };
  const tk = await readTicket(t, a.shopId);
  if (!tk) return { ok: false, error: "Scan trop ancien. Scannez à nouveau la carte." };
  const amount = amountEuros?.trim() ? Math.round(Number(amountEuros.replace(",", ".")) * 100) : null;
  const db = createAdminClient();
  const { error } = await db.rpc("redeem", { p_shop: a.shopId, p_card: tk.cardId, p_amount_cents: amount, p_staff: a.staffId, p_device: a.deviceId, p_actor: a.userId });
  if (error) return { ok: false, error: visitError(error.message) };
  await db.from("audit_log").insert({ shop_id: a.shopId, actor_user_id: a.userId, actor_staff_id: a.staffId, action: "reward.redeem", target: tk.cardId });
  const card = await view(a.shopId, tk.cardId, tk.source);
  return { ok: true, card: card!, message: "Récompense utilisée." };
}
