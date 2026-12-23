"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { stripe } from "@/lib/stripe";
import { audit } from "@/lib/audit";
import { env } from "@/lib/env";
import { isRitournelPrice } from "@/lib/admin";
import type { FormState } from "@/components/Submit";
import { keep } from "@/lib/form";

const refresh = (id?: string) => { revalidatePath("/admin", "layout"); if (id) revalidatePath(`/admin/commerces/${id}`); };

export async function setSuspended(form: FormData) {
  const admin = await requireAdmin();
  const id = z.uuid().parse(form.get("id"));
  const suspended = form.get("suspended") === "1";
  await createAdminClient().from("shops").update({ suspended }).eq("id", id);
  await audit({ shopId: id, userId: admin.id, action: suspended ? "admin.suspend" : "admin.unsuspend" });
  refresh(id);
}

type ShopBilling = { subscription_status: string; trial_ends_at: string | null; stripe_subscription_id: string | null };

/** Ajoute des jours d'essai (dans Stripe aussi si l'abonnement est en essai). Renvoie la nouvelle date de fin, ou une erreur. */
async function addTrialDays(id: string, shop: ShopBilling, days: number): Promise<{ end: Date } | { error: string }> {
  const base = Math.max(Date.now(), shop.trial_ends_at ? new Date(shop.trial_ends_at).getTime() : 0);
  const end = new Date(base + days * 86400000);
  if (shop.stripe_subscription_id && shop.subscription_status === "trialing") {
    try {
      await stripe().subscriptions.update(shop.stripe_subscription_id, { trial_end: Math.floor(end.getTime() / 1000), proration_behavior: "none" });
    } catch (e) {
      return { error: `Stripe a refusé la prolongation (${(e as { code?: string }).code ?? "erreur"}).` };
    }
  }
  await createAdminClient().from("shops").update({ trial_ends_at: end.toISOString(), ...(shop.stripe_subscription_id ? {} : { subscription_status: "trialing" }) }).eq("id", id);
  return { end };
}
const dayFr = (d: Date) => d.toLocaleDateString("fr-FR", { timeZone: "Europe/Paris" });

/** Prolonge (ou offre) le mois d'essai. Si un abonnement Stripe est en essai, Stripe est mis à jour aussi. */
export async function extendTrial(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = z.uuid().parse(form.get("id"));
  const days = z.coerce.number().int().min(1).max(365).safeParse(form.get("days"));
  if (!days.success) return { error: "Indiquez un nombre de jours entre 1 et 365." };
  const { data: shop } = await createAdminClient().from("shops").select("subscription_status, trial_ends_at, stripe_subscription_id").eq("id", id).single();
  if (!shop) return { error: "Commerce introuvable." };
  if (shop.stripe_subscription_id && shop.subscription_status === "active") return { error: "Ce commerce paie déjà : utilisez plutôt « Offrir un mois »." };
  const r = await addTrialDays(id, shop, days.data);
  if ("error" in r) return { error: r.error };
  await audit({ shopId: id, userId: admin.id, action: "admin.trial_extend", details: { days: days.data, until: r.end.toISOString() } });
  refresh(id);
  return { ok: `Essai prolongé jusqu'au ${dayFr(r.end)}.` };
}

/**
 * Offre un mois en un clic :
 * - en essai ou sans abonnement Stripe : 30 jours d'essai en plus ;
 * - abonné payant : une remise du montant d'un mois sur la prochaine facture (coupon Stripe à usage unique).
 */
export async function giftMonth(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = z.uuid().parse(form.get("id"));
  const db = createAdminClient();
  const { data: shop } = await db.from("shops").select("name, subscription_status, trial_ends_at, stripe_subscription_id").eq("id", id).single();
  if (!shop) return { error: "Commerce introuvable." };

  if (!shop.stripe_subscription_id || shop.subscription_status === "trialing" || shop.subscription_status === "none") {
    if (shop.stripe_subscription_id && shop.subscription_status === "none") return { error: "Paiement jamais finalisé : le commerçant doit d'abord terminer son inscription." };
    const r = await addTrialDays(id, shop, 30);
    if ("error" in r) return { error: r.error };
    await audit({ shopId: id, userId: admin.id, action: "admin.gift_month", details: { kind: "trial", until: r.end.toISOString() } });
    refresh(id);
    return { ok: `Mois offert : essai jusqu'au ${dayFr(r.end)}.` };
  }
  if (!["active", "past_due", "unpaid"].includes(shop.subscription_status)) return { error: "Abonnement résilié : offrez plutôt un code promo pour son retour." };

  try {
    const sub = await stripe().subscriptions.retrieve(shop.stripe_subscription_id);
    if (["canceled", "incomplete_expired"].includes(sub.status)) return { error: "Abonnement résilié dans Stripe : offrez plutôt un code promo." };
    const item = sub.items.data.find((it) => isRitournelPrice(it.price.id)) ?? sub.items.data[0];
    const unit = (item?.price.unit_amount ?? 0) * (item?.quantity ?? 1);
    const monthly = Math.round(item?.price.recurring?.interval === "year" ? unit / 12 / (item.price.recurring.interval_count ?? 1) : unit / (item?.price.recurring?.interval_count ?? 1));
    if (!item || monthly <= 0) return { error: "Formule introuvable sur cet abonnement." };
    const product = typeof item.price.product === "string" ? item.price.product : item.price.product.id;
    const coupon = await stripe().coupons.create({
      amount_off: monthly, currency: item.price.currency, duration: "once",
      applies_to: { products: [product] }, max_redemptions: 1,
      name: "Un mois offert", metadata: { app: "ritournel", shop_id: id, kind: "gift_month" },
    });
    // on garde les remises déjà en place et on ajoute la nôtre
    const existing = (sub.discounts ?? []).map((d) => (typeof d === "string" ? { discount: d } : { discount: d.id }));
    await stripe().subscriptions.update(sub.id, { discounts: [...existing, { coupon: coupon.id }], proration_behavior: "none" });
    await audit({ shopId: id, userId: admin.id, action: "admin.gift_month", target: coupon.id, details: { kind: "discount", amount_cents: monthly } });
    refresh(id);
    return { ok: `Mois offert : ${(monthly / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR" })} déduits de la prochaine facture.` };
  } catch (e) {
    return { error: `Stripe a refusé (${(e as { code?: string }).code ?? "erreur"}).` };
  }
}

export async function saveNote(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const id = z.uuid().parse(form.get("id"));
  const note = String(form.get("note") ?? "").slice(0, 4000);
  const { error } = await createAdminClient().from("admin_notes").upsert({ shop_id: id, note, updated_at: new Date().toISOString() });
  if (error) return { error: "Enregistrement impossible." };
  await audit({ shopId: id, userId: admin.id, action: "admin.note" });
  refresh(id);
  return { ok: "Note enregistrée." };
}

export async function resolveFraud(form: FormData) {
  const admin = await requireAdmin();
  const id = z.coerce.number().int().parse(form.get("id"));
  const db = createAdminClient();
  const { data } = await db.from("fraud_alerts").update({ resolved: true }).eq("id", id).select("shop_id").single();
  await audit({ shopId: data?.shop_id ?? null, userId: admin.id, action: "admin.fraud_resolve", target: String(id) });
  refresh();
}

/* ---------- codes promo Stripe ---------- */
const promoSchema = z.object({
  code: z.string().trim().toUpperCase().regex(/^[A-Z0-9_-]{3,30}$/, "Le code : 3 à 30 lettres, chiffres, tirets."),
  percent: z.coerce.number().min(1, "Réduction entre 1 et 100 %.").max(100, "Réduction entre 1 et 100 %."),
  duration: z.enum(["once", "repeating", "forever"]),
  months: z.coerce.number().int().min(1).max(36).optional(),
  max: z.coerce.number().int().min(0).max(100000).optional(),
  expires: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
});

export async function createPromo(_: FormState, form: FormData): Promise<FormState> {
  const values = keep(form, "code", "percent", "duration", "months", "max", "expires");
  const admin = await requireAdmin();
  const p = promoSchema.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: p.error.issues[0].message, values };
  const v = p.data;
  try {
    const price = await stripe().prices.retrieve(env.stripePriceMonthly);
    const product = typeof price.product === "string" ? price.product : price.product.id;
    const coupon = await stripe().coupons.create({
      applies_to: { products: [product] }, // valable uniquement sur l'abonnement Ritournel
      percent_off: v.percent, duration: v.duration,
      ...(v.duration === "repeating" ? { duration_in_months: v.months ?? 3 } : {}),
      name: `${v.code} · -${v.percent} %`,
      metadata: { app: "ritournel" },
    });
    await stripe().promotionCodes.create({
      promotion: { type: "coupon", coupon: coupon.id },
      code: v.code,
      metadata: { app: "ritournel" },
      ...(v.max ? { max_redemptions: v.max } : {}),
      ...(v.expires ? { expires_at: Math.floor(new Date(`${v.expires}T23:59:59+01:00`).getTime() / 1000) } : {}),
    });
  } catch (e) {
    const err = e as { code?: string; message?: string };
    if (err.code === "resource_already_exists" || /already exists/i.test(err.message ?? "")) return { error: "Ce code existe déjà.", values };
    return { error: `Stripe a refusé (${err.code ?? "erreur"}).` };
  }
  await audit({ userId: admin.id, action: "admin.promo_create", target: v.code, details: { percent: v.percent, duration: v.duration } });
  revalidatePath("/admin/promos");
  return { ok: `Code ${v.code} créé. Les commerçants peuvent le saisir sur la page de paiement.` };
}

export async function togglePromo(form: FormData) {
  const admin = await requireAdmin();
  const id = z.string().regex(/^promo_[A-Za-z0-9]+$/).parse(form.get("id"));
  const active = form.get("active") === "1";
  await stripe().promotionCodes.update(id, { active });
  await audit({ userId: admin.id, action: active ? "admin.promo_enable" : "admin.promo_disable", target: id });
  revalidatePath("/admin/promos");
}

/* ---------- réglages du site ---------- */
export async function saveSettings(_: FormState, form: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const maintenance_message = String(form.get("maintenance_message") ?? "").trim().slice(0, 300);
  const signup_open = form.get("signup_open") === "on";
  const { error } = await createAdminClient().from("app_settings").update({ maintenance_message, signup_open, updated_at: new Date().toISOString() }).eq("id", 1);
  if (error) return { error: "Enregistrement impossible." };
  await audit({ userId: admin.id, action: "admin.settings", details: { signup_open, maintenance: !!maintenance_message } });
  revalidatePath("/", "layout");
  return { ok: "Réglages enregistrés et appliqués au site." };
}

/* ---------- utilisateurs ---------- */
export async function setAdmin(form: FormData) {
  const admin = await requireAdmin();
  const id = z.uuid().parse(form.get("id"));
  const on = form.get("on") === "1";
  if (id === admin.id && !on) return; // on ne se retire pas soi-même ses droits
  await createAdminClient().from("profiles").update({ is_admin: on }).eq("id", id);
  await audit({ userId: admin.id, action: on ? "admin.grant" : "admin.revoke", target: id });
  revalidatePath("/admin/utilisateurs");
}
