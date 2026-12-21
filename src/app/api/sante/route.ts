import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * État de santé : vérifie que le serveur joint la base. Ne révèle aucun secret,
 * seulement l'hôte Supabase configuré, le type de clé et le message d'erreur éventuel.
 */
export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = process.env.SUPABASE_SECRET_KEY ?? "";
  const keyType = key.startsWith("sb_secret_") ? "sb_secret" : key.startsWith("sb_publishable_") ? "publishable (mauvaise clé)" : key.startsWith("eyJ") ? "jwt" : key ? "inconnu" : "absente";
  let host = "invalide";
  try { host = new URL(url).host; } catch {}
  const missing = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "SUPABASE_SECRET_KEY", "QR_SIGNING_SECRET", "SESSION_SECRET", "STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET", "STRIPE_PRICE_COMMERCE_MONTHLY", "STRIPE_PRICE_COMMERCE_YEARLY", "NEXT_PUBLIC_APP_URL"].filter((k) => !process.env[k]);
  let db: string;
  try {
    const { error } = await createAdminClient().from("shops").select("id", { head: true, count: "exact" });
    db = error ? `erreur : ${error.code ?? ""} ${error.message}` : "ok";
  } catch (e) {
    db = `exception : ${(e as Error).message}`;
  }
  return NextResponse.json({ db, supabase_host: host, cle_serveur: keyType, variables_manquantes: missing }, { status: db === "ok" ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
