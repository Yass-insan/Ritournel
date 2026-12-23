import type Stripe from "stripe";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { allUsers, ownersByShop } from "@/lib/admin-users";
import { isRitournelPrice, STATUS, daysAgoIso } from "@/lib/admin";
import { stripe } from "@/lib/stripe";
import { audit } from "@/lib/audit";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

type Cell = string | number | boolean | null | undefined;

/** Cellule CSV sûre : guillemets doublés, et pas de formule exécutable à l'ouverture dans Excel. */
function cell(v: Cell) {
  let s = v == null ? "" : typeof v === "boolean" ? (v ? "oui" : "non") : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
const csv = (head: string[], rows: Cell[][]) => "\uFEFF" + [head, ...rows].map((r) => r.map(cell).join(";")).join("\r\n") + "\r\n";
const d = (s: string | number | null | undefined) =>
  s == null ? "" : new Date(typeof s === "number" ? s * 1000 : s).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Paris" });
const money = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

async function shopsCsv() {
  const db = createAdminClient();
  const [{ data: shops }, { data: customers }, { data: tx }, owners] = await Promise.all([
    db.from("shops").select("id, name, slug, trade, address, subscription_status, billing_interval, suspended, trial_ends_at, current_period_end, cancel_at_period_end, stripe_customer_id, created_at").order("created_at", { ascending: false }).limit(5000),
    db.from("cards").select("shop_id").limit(200000),
    db.from("transactions").select("shop_id").eq("type", "visit").gte("created_at", daysAgoIso(30)).limit(200000),
    ownersByShop(),
  ]);
  const count = (list: { shop_id: string }[] | null) => { const m = new Map<string, number>(); for (const r of list ?? []) m.set(r.shop_id, (m.get(r.shop_id) ?? 0) + 1); return m; };
  const cc = count(customers), vc = count(tx);
  return csv(
    ["Commerce", "Adresse de la carte", "Métier", "Adresse", "E-mail du gérant", "Statut", "Suspendu", "Formule", "Fin d'essai", "Prochaine échéance", "Résiliation demandée", "Cartes distribuées", "Passages 30 j", "Client Stripe", "Inscrit le", "Identifiant"],
    (shops ?? []).map((s) => [s.name, `/c/${s.slug}`, s.trade, s.address, owners.get(s.id)?.email, STATUS[s.subscription_status]?.label ?? s.subscription_status, s.suspended,
      s.billing_interval === "month" ? "Mensuelle" : "Annuelle", d(s.trial_ends_at), d(s.current_period_end), s.cancel_at_period_end, cc.get(s.id) ?? 0, vc.get(s.id) ?? 0, s.stripe_customer_id, d(s.created_at), s.id]),
  );
}

async function paymentsCsv() {
  const { data: shops } = await createAdminClient().from("shops").select("id, name, stripe_customer_id").not("stripe_customer_id", "is", null);
  const byCustomer = new Map((shops ?? []).map((s) => [s.stripe_customer_id as string, s.name]));
  const cust = (c: string | Stripe.Customer | Stripe.DeletedCustomer | null) => (typeof c === "string" ? c : c?.id ?? "");
  const rows: Cell[][] = [];
  const INV: Record<string, string> = { paid: "Payée", open: "En attente", uncollectible: "Irrécouvrable", void: "Annulée", draft: "Brouillon" };
  let seen = 0;
  for await (const inv of stripe().invoices.list({ limit: 100 })) {
    if (++seen > 5000) break;
    const c = cust(inv.customer);
    if (!byCustomer.has(c)) continue; // le compte Stripe sert aussi à d'autres activités
    const line = inv.lines.data.find((l) => {
      const p = l.pricing?.price_details?.price;
      return isRitournelPrice(typeof p === "string" ? p : p?.id);
    });
    const p = line?.pricing?.price_details?.price;
    const priceId = typeof p === "string" ? p : p?.id;
    rows.push([d(inv.created), byCustomer.get(c), inv.number, INV[inv.status ?? ""] ?? inv.status, money(inv.total), money(inv.amount_paid), inv.currency.toUpperCase(),
      priceId ? (priceId === env.stripePriceMonthly ? "Mensuelle" : "Annuelle") : "", inv.customer_email, inv.id]);
  }
  return csv(["Date", "Commerce", "Numéro de facture", "Statut", "Montant TTC", "Payé", "Devise", "Formule", "E-mail de facturation", "Identifiant Stripe"], rows);
}

async function usersCsv() {
  const db = createAdminClient();
  const [users, { data: profiles }, { data: members }] = await Promise.all([
    allUsers(),
    db.from("profiles").select("id, full_name, is_admin"),
    db.from("shop_members").select("user_id, role, shops(name)"),
  ]);
  const prof = new Map((profiles ?? []).map((p) => [p.id, p]));
  const shopsOf = new Map<string, string[]>();
  for (const m of members ?? []) {
    const n = (m.shops as unknown as { name: string } | null)?.name;
    if (n) shopsOf.set(m.user_id, [...(shopsOf.get(m.user_id) ?? []), `${n} (${m.role === "owner" ? "gérant" : "responsable"})`]);
  }
  return csv(["E-mail", "Nom", "Commerce(s)", "E-mail confirmé", "Administrateur", "Inscrit le", "Dernière connexion", "Identifiant"],
    users.map((u) => [u.email, prof.get(u.id)?.full_name, (shopsOf.get(u.id) ?? []).join(", "), !!u.email_confirmed_at, !!prof.get(u.id)?.is_admin, d(u.created_at), d(u.last_sign_in_at), u.id]));
}

const BUILDERS: Record<string, () => Promise<string>> = { commerces: shopsCsv, paiements: paymentsCsv, utilisateurs: usersCsv };

export async function GET(_: Request, { params }: { params: Promise<{ type: string }> }) {
  const admin = await requireAdmin();
  const { type } = await params;
  const build = BUILDERS[type];
  if (!build) return NextResponse.json({ error: "export inconnu" }, { status: 404 });
  let body: string;
  try {
    body = await build();
  } catch (e) {
    return new NextResponse(`Export impossible (${(e as { type?: string }).type ?? "erreur"}).`, { status: 502, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  await audit({ userId: admin.id, action: "admin.export", target: type });
  const day = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
  return new NextResponse(body, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="ritournel-${type}-${day}.csv"`,
      "cache-control": "no-store",
    },
  });
}
