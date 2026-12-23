import "server-only";
import { stripe } from "@/lib/stripe";
import { env } from "@/lib/env";

/**
 * Configuration du portail client propre à Ritournel (le compte Stripe sert aussi à une autre activité :
 * on ne touche pas à son portail par défaut). Elle est créée au premier besoin puis réutilisée.
 * Les raisons de résiliation y sont activées : elles remontent dans la console admin.
 */
let cached: string | undefined;

const features = {
  customer_update: { enabled: true, allowed_updates: ["email", "address", "name", "tax_id"] as ("email" | "address" | "name" | "tax_id")[] },
  invoice_history: { enabled: true },
  payment_method_update: { enabled: true },
  subscription_cancel: {
    enabled: true,
    mode: "at_period_end" as const,
    proration_behavior: "none" as const,
    cancellation_reason: {
      enabled: true,
      options: ["too_expensive", "missing_features", "switched_service", "unused", "too_complex", "customer_service", "low_quality", "other"] as (
        "too_expensive" | "missing_features" | "switched_service" | "unused" | "too_complex" | "customer_service" | "low_quality" | "other")[],
    },
  },
};

export async function ritournelPortalConfig(): Promise<string> {
  if (cached) return cached;
  for await (const c of stripe().billingPortal.configurations.list({ active: true, limit: 100 })) {
    if (c.metadata?.app !== "ritournel") continue;
    if (!c.features.subscription_cancel.enabled || !c.features.subscription_cancel.cancellation_reason.enabled) {
      await stripe().billingPortal.configurations.update(c.id, { features });
    }
    return (cached = c.id);
  }
  const created = await stripe().billingPortal.configurations.create({
    name: "Ritournel",
    business_profile: {
      headline: "Ritournel : gérez votre abonnement",
      privacy_policy_url: `${env.appUrl}/confidentialite`,
      terms_of_service_url: `${env.appUrl}/cgv`,
    },
    default_return_url: `${env.appUrl}/app/abonnement`,
    features,
    metadata: { app: "ritournel" },
  });
  return (cached = created.id);
}

/** Pour la console admin : crée la configuration si besoin et confirme que les raisons de résiliation sont actives. */
export async function portalStatus(): Promise<{ ok: boolean; id?: string; reasons?: boolean; error?: string }> {
  try {
    const id = await ritournelPortalConfig();
    const c = await stripe().billingPortal.configurations.retrieve(id);
    return { ok: c.active, id, reasons: c.features.subscription_cancel.enabled && c.features.subscription_cancel.cancellation_reason.enabled };
  } catch (e) {
    return { ok: false, error: (e as { code?: string; type?: string }).code ?? (e as { type?: string }).type ?? "erreur" };
  }
}
