import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { stripe } from "@/lib/stripe";
import { clean } from "@/lib/env";

/**
 * État de santé : vérifie que le serveur joint la base. Ne révèle aucun secret,
 * seulement l'hôte Supabase configuré, le type de clé et le message d'erreur éventuel.
 */
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = (process.env.SUPABASE_SECRET_KEY ?? "").trim();
  const keyType = key.startsWith("sb_secret_") ? "sb_secret" : key.startsWith("sb_publishable_") ? "publishable (mauvaise clé)" : key.startsWith("eyJ") ? "jwt" : key ? "inconnu" : "absente";
  let host = "invalide";
  try { host = new URL(url).host; } catch {}
  const missing = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY", "QR_SIGNING_SECRET", "SESSION_SECRET", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "STRIPE_PRICE_COMMERCE_MONTHLY", "STRIPE_PRICE_COMMERCE_YEARLY", "NEXT_PUBLIC_APP_URL"].filter((k) => !process.env[k]);
  let db: string;
  try {
    const { error } = await createAdminClient().from("shops").select("id", { head: true, count: "exact" });
    db = error ? `erreur ${error.code || "connexion"}` : "ok";
  } catch (e) {
    db = `exception ${(e as Error).name}`;
  }
  // Stripe : type de clé et accès aux deux prix. Jamais le message d'erreur (il peut contenir un bout de clé).
  const sk = clean("STRIPE_SECRET_KEY", process.env.STRIPE_SECRET_KEY);
  const stripeKey = /^(sk|rk)_(live|test)_/.test(sk) ? sk.slice(0, 7)
    : sk.startsWith("pk_") ? "publishable (mauvaise clé : il faut la clé secrète sk_live_)"
    : sk.startsWith("whsec_") ? "secret webhook (mauvaise clé : il faut la clé secrète sk_live_)"
    : sk.startsWith("price_") || sk.startsWith("prod_") ? "identifiant de prix (mauvaise valeur)"
    : sk.startsWith("sb_") ? "clé Supabase (mauvaise valeur)"
    : sk ? `format inconnu (${sk.length} caractères)` : "absente";
  const prix: Record<string, string> = {};
  for (const [nom, v] of [["mensuel", "STRIPE_PRICE_COMMERCE_MONTHLY"], ["annuel", "STRIPE_PRICE_COMMERCE_YEARLY"]] as const) {
    const id = (process.env[v] ?? "").replace(/\s+/g, "");
    if (!id) { prix[nom] = "absent"; continue; }
    try {
      const p = await stripe().prices.retrieve(id);
      prix[nom] = `${p.active ? "ok" : "inactif"}${p.livemode ? " (live)" : " (test)"}`;
    } catch (e) {
      const err = e as { type?: string; code?: string };
      prix[nom] = `erreur ${err.type ?? "inconnue"}${err.code ? " " + err.code : ""}`;
    }
  }
  const webhook = (process.env.STRIPE_WEBHOOK_SECRET ?? "").trim().startsWith("whsec_") ? "ok" : "format inattendu";
  return NextResponse.json({ db, stripe: { cle: stripeKey, prix, webhook }, supabase_host: host, cle_serveur: keyType, variables_manquantes: missing }, { status: db === "ok" ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
