import type Stripe from "stripe";
import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { env } from "@/lib/env";
import { stripe, toSubStatus } from "@/lib/stripe";

/** Webhook Stripe : seule source de vérité pour le statut d'abonnement des commerces. */
export async function POST(req: NextRequest) {
  const sig = req.headers.get("stripe-signature");
  if (!sig) return NextResponse.json({ error: "signature manquante" }, { status: 400 });
  let event: Stripe.Event;
  try {
    event = await stripe().webhooks.constructEventAsync(await req.text(), sig, env.stripeWebhookSecret);
  } catch {
    return NextResponse.json({ error: "signature invalide" }, { status: 400 });
  }

  const db = createAdminClient();
  const { data: seen } = await db.from("stripe_events").select("id").eq("id", event.id).maybeSingle();
  if (seen) return NextResponse.json({ received: true, duplicate: true });

  switch (event.type) {
    case "checkout.session.completed": {
      const s = event.data.object;
      if (s.mode === "subscription" && typeof s.subscription === "string") {
        await syncSubscription(db, await stripe().subscriptions.retrieve(s.subscription), s.client_reference_id);
      }
      break;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
    case "customer.subscription.paused":
    case "customer.subscription.resumed":
      await syncSubscription(db, event.data.object);
      break;
    case "invoice.payment_failed": {
      const inv = event.data.object;
      const customer = typeof inv.customer === "string" ? inv.customer : inv.customer?.id;
      const { data: shop } = await db.from("shops").select("id").eq("stripe_customer_id", customer ?? "").maybeSingle();
      if (shop) await db.from("audit_log").insert({ shop_id: shop.id, action: "billing.payment_failed", target: inv.id, details: { amount_due: inv.amount_due, attempt: inv.attempt_count } });
      break;
    }
  }

  await db.from("stripe_events").insert({ id: event.id, type: event.type });
  return NextResponse.json({ received: true });
}

async function syncSubscription(db: ReturnType<typeof createAdminClient>, sub: Stripe.Subscription, shopHint?: string | null) {
  const customer = typeof sub.customer === "string" ? sub.customer : sub.customer.id;
  const shopId = sub.metadata?.shop_id || shopHint;
  const item = sub.items.data[0];
  const ts = (n?: number | null) => (n ? new Date(n * 1000).toISOString() : null);
  const patch = {
    stripe_customer_id: customer,
    stripe_subscription_id: sub.id,
    subscription_status: toSubStatus(sub.status),
    // on garde la trace de l'essai déjà consommé : il n'est offert qu'une fois
    ...(sub.trial_end ? { trial_ends_at: ts(sub.trial_end) } : {}),
    current_period_end: ts(item?.current_period_end),
    cancel_at_period_end: sub.cancel_at_period_end || !!sub.cancel_at,
    billing_interval: item?.price.recurring?.interval === "month" ? "month" : "year",
  };
  const q = db.from("shops").update(patch);
  const { data } = shopId ? await q.eq("id", shopId).select("id") : await q.eq("stripe_customer_id", customer).select("id");
  if (data?.[0]) await db.from("audit_log").insert({ shop_id: data[0].id, action: "billing.sync", target: sub.id, details: { status: sub.status } });
}
