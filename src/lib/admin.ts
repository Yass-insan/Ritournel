import "server-only";
import type Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { stripe } from "@/lib/stripe";
import { env } from "@/lib/env";

/** Le compte Stripe peut servir à d'autres activités : on ne garde que ce qui concerne Ritournel. */
export const isRitournelPrice = (id: string | undefined) => !!id && [env.stripePriceMonthly, env.stripePriceYearly].includes(id);

export const STATUS: Record<string, { label: string; tone: "" | "warn" | "bad" | "mute" }> = {
  none: { label: "Pas activé", tone: "mute" },
  trialing: { label: "Mois offert", tone: "" },
  active: { label: "Payant", tone: "" },
  past_due: { label: "Impayé", tone: "bad" },
  unpaid: { label: "Impayé", tone: "bad" },
  canceled: { label: "Résilié", tone: "mute" },
  incomplete: { label: "Paiement incomplet", tone: "warn" },
};

export const euro = (n: number) => n.toLocaleString("fr-FR", { style: "currency", currency: "EUR" });
export const dateFr = (s: string | number | null | undefined, withTime = false) =>
  s == null ? "–" : new Date(typeof s === "number" ? s * 1000 : s).toLocaleString("fr-FR", withTime
    ? { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" }
    : { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Paris" });

export const stripeDashboard = (path: string) => `https://dashboard.stripe.com/${path}`;

export async function getSettings() {
  try {
    const { data } = await createAdminClient().from("app_settings").select("maintenance_message, signup_open").eq("id", 1).maybeSingle();
    return { maintenance_message: data?.maintenance_message ?? "", signup_open: data?.signup_open ?? true };
  } catch {
    return { maintenance_message: "", signup_open: true };
  }
}

/** Revenu récurrent mensuel réel, calculé depuis les abonnements Stripe actifs ou impayés. */
export async function stripeSubscriptions(): Promise<{ subs: Stripe.Subscription[]; mrr: number; error?: string }> {
  try {
    const subs: Stripe.Subscription[] = [];
    for await (const s of stripe().subscriptions.list({ status: "all", limit: 100 })) {
      if (!s.items.data.some((it) => isRitournelPrice(it.price.id))) continue;
      subs.push(s);
      if (subs.length >= 1000) break;
    }
    let mrr = 0;
    for (const s of subs) {
      if (!["active", "past_due"].includes(s.status)) continue;
      for (const it of s.items.data.filter((x) => isRitournelPrice(x.price.id))) {
        const amt = (it.price.unit_amount ?? 0) * (it.quantity ?? 1) / 100;
        const iv = it.price.recurring?.interval;
        const n = it.price.recurring?.interval_count ?? 1;
        mrr += iv === "year" ? amt / (12 * n) : iv === "month" ? amt / n : iv === "week" ? amt * 52 / 12 / n : amt * 365 / 12 / n;
      }
    }
    return { subs, mrr: Math.round(mrr * 100) / 100 };
  } catch (e) {
    return { subs: [], mrr: 0, error: (e as { type?: string }).type ?? "erreur" };
  }
}

/** 12 dernières semaines (lundi, UTC) avec un compteur par semaine. */
export function weekly(dates: string[], weeks = 12) {
  const now = new Date();
  const monday = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - ((now.getUTCDay() + 6) % 7)));
  const buckets = Array.from({ length: weeks }, (_, i) => {
    const d = new Date(monday.getTime() - (weeks - 1 - i) * 7 * 86400000);
    return { start: d.getTime(), label: d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" }), n: 0 };
  });
  for (const s of dates) {
    const t = new Date(s).getTime();
    for (let i = buckets.length - 1; i >= 0; i--) if (t >= buckets[i].start) { if (i < buckets.length) buckets[i].n++; break; }
  }
  return buckets;
}

/** Horodatages calculés côté serveur, à chaque requête. */
export const nowMs = () => Date.now();
export const daysAgoIso = (n: number) => new Date(Date.now() - n * 86400000).toISOString();
