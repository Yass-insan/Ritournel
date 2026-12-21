import "server-only";
import Stripe from "stripe";
import { env } from "@/lib/env";

let client: Stripe | null = null;
export function stripe() {
  client ??= new Stripe(env.stripeSecretKey);
  return client;
}

/** Traduit le statut Stripe en statut d'abonnement Ritournel. */
export function toSubStatus(s: Stripe.Subscription.Status) {
  switch (s) {
    case "trialing": return "trialing";
    case "active": return "active";
    case "past_due": return "past_due";
    case "unpaid": return "unpaid";
    case "canceled":
    case "incomplete_expired": return "canceled";
    default: return "incomplete";
  }
}
