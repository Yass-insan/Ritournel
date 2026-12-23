"use server";
import { redirect } from "next/navigation";
import { requireShop, requireUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { ritournelPortalConfig } from "@/lib/portal";
import { stripe } from "@/lib/stripe";
import { PLAN_COMMERCE } from "@/lib/pricing";
import { audit } from "@/lib/audit";

/** Ouvre la page de paiement Stripe pour démarrer l'abonnement (avec le mois offert la première fois). */
export async function startCheckout(form: FormData) {
  const { shop } = await requireShop({ owner: true });
  const user = await requireUser();
  const interval = form.get("interval") === "month" ? "month" : "year";
  let url: string;
  try {
    url = await createCheckout(shop, user, interval);
  } catch (e) {
    const err = e as { type?: string; code?: string; name?: string };
    console.error("checkout_failed", err.type ?? err.name, err.code ?? "");
    redirect("/app/abonnement?erreur=paiement");
  }
  redirect(url);
}

async function createCheckout(
  shop: Awaited<ReturnType<typeof requireShop>>["shop"],
  user: Awaited<ReturnType<typeof requireUser>>,
  interval: "month" | "year",
): Promise<string> {
  const db = createAdminClient();

  let customer = shop.stripe_customer_id;
  if (!customer) {
    const c = await stripe().customers.create({
      email: user.email,
      name: shop.name,
      preferred_locales: ["fr"],
      metadata: { shop_id: shop.id },
    }, { idempotencyKey: `customer-${shop.id}` });
    customer = c.id;
    await db.from("shops").update({ stripe_customer_id: customer }).eq("id", shop.id);
  }

  // Premier abonnement : 30 jours offerts, ou la fin du mois offert déjà en cours (Stripe exige au moins 48 h d'avance)
  const trialEnd = shop.trial_ends_at ? Math.floor(new Date(shop.trial_ends_at).getTime() / 1000) : 0;
  const trial = shop.stripe_subscription_id ? {}
    : !shop.trial_ends_at ? { trial_period_days: PLAN_COMMERCE.trialDays }
    : trialEnd > Date.now() / 1000 + 49 * 3600 ? { trial_end: trialEnd }
    : {};
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    customer,
    client_reference_id: shop.id,
    locale: "fr",
    line_items: [{ price: interval === "month" ? env.stripePriceMonthly : env.stripePriceYearly, quantity: 1 }],
    subscription_data: {
      metadata: { shop_id: shop.id },
      ...trial,
    },
    payment_method_collection: "always",
    // TVA automatique : à activer (STRIPE_AUTOMATIC_TAX=true) une fois l'adresse renseignée dans Stripe > Settings > Tax
    automatic_tax: { enabled: process.env.STRIPE_AUTOMATIC_TAX?.trim() === "true" },
    tax_id_collection: { enabled: true },
    billing_address_collection: "required",
    customer_update: { address: "auto", name: "auto" },
    allow_promotion_codes: true,
    success_url: `${env.appUrl}/app/abonnement?ok=1`,
    cancel_url: `${env.appUrl}/app/abonnement`,
  });
  await audit({ shopId: shop.id, userId: user.id, action: "billing.checkout", details: { interval } });
  return session.url!;
}

/** Portail Stripe : changer de carte bancaire, télécharger les factures, résilier. */
export async function openPortal() {
  const { shop } = await requireShop({ owner: true });
  if (!shop.stripe_customer_id) redirect("/app/abonnement");
  let url: string;
  try {
    const session = await stripe().billingPortal.sessions.create({
      customer: shop.stripe_customer_id,
      configuration: await ritournelPortalConfig(),
      locale: "fr",
      return_url: `${env.appUrl}/app/abonnement`,
    });
    url = session.url;
  } catch {
    redirect("/app/abonnement?erreur=portail");
  }
  redirect(url);
}
