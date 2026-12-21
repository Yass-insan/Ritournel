import "server-only";

/** Nettoie une valeur collée dans Vercel : espaces, retours à la ligne, guillemets, préfixe « NOM= ». */
export function clean(name: string, raw: string | undefined): string {
  let v = (raw ?? "").replace(/\s+/g, "");
  if (v.startsWith(`${name}=`)) v = v.slice(name.length + 1);
  v = v.replace(/^["'`]+|["'`]+$/g, "");
  return v;
}

function req(name: string): string {
  // retire espaces et retours à la ligne collés par erreur dans Vercel
  const v = clean(name, process.env[name]);
  if (!v) throw new Error(`Variable d'environnement manquante : ${name}`);
  return v;
}

/** Variables lues à la demande, pour que le build passe sans secrets. */
export const env = {
  get supabaseUrl() { return req("NEXT_PUBLIC_SUPABASE_URL"); },
  get supabasePublishableKey() { return req("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"); },
  get supabaseSecretKey() { return req("SUPABASE_SECRET_KEY"); },
  get appUrl() { return (process.env.NEXT_PUBLIC_APP_URL?.replace(/\s+/g, "") || "http://localhost:3000").replace(/\/$/, ""); },
  /** Secret long et aléatoire (32 octets ou plus) qui signe les QR codes des cartes. */
  get qrSecret() { return req("QR_SIGNING_SECRET"); },
  /** Secret long et aléatoire qui signe les sessions de caisse (appareil et employé). */
  get sessionSecret() { return req("SESSION_SECRET"); },
  get stripeSecretKey() { return req("STRIPE_SECRET_KEY"); },
  get stripeWebhookSecret() { return req("STRIPE_WEBHOOK_SECRET"); },
  get stripePriceMonthly() { return req("STRIPE_PRICE_COMMERCE_MONTHLY"); },
  get stripePriceYearly() { return req("STRIPE_PRICE_COMMERCE_YEARLY"); },
};
