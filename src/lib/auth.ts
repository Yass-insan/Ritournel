import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { Shop } from "@/lib/types";

/** Utilisateur connecté, vérifié auprès du serveur d'authentification. */
export const getUser = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  return data.user ?? null;
});

export async function requireUser() {
  const user = await getUser();
  if (!user) redirect("/connexion");
  return user;
}

/** Commerce de l'utilisateur connecté (lu à travers la RLS). Redirige vers l'onboarding s'il n'en a pas. */
export const getCurrentShop = cache(async (): Promise<{ shop: Shop; role: "owner" | "manager" } | null> => {
  const user = await getUser();
  if (!user) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("shop_members")
    .select("role, shops(*)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (!data?.shops) return null;
  return { shop: data.shops as unknown as Shop, role: data.role as "owner" | "manager" };
});

export async function requireShop(opts: { owner?: boolean } = {}) {
  await requireUser();
  const cur = await getCurrentShop();
  if (!cur) redirect("/app/bienvenue");
  if (opts.owner && cur.role !== "owner") redirect("/app");
  return cur;
}

/** Console admin : drapeau is_admin en base ET double authentification validée sur cette session. */
export async function requireAdmin() {
  const user = await requireUser();
  const supabase = await createClient();
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  const { data: profile } = await supabase.from("profiles").select("is_admin").eq("id", user.id).single();
  if (!profile?.is_admin) redirect("/app");
  // Double authentification de la console : désactivée pendant les tests.
  // À réactiver avant le lancement : variable Vercel ADMIN_REQUIRE_MFA=true
  if (process.env.ADMIN_REQUIRE_MFA?.trim() === "true" && aal?.currentLevel !== "aal2") redirect("/app/compte?admin=1");
  return user;
}
