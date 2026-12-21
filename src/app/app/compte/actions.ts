"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { requireUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import type { FormState } from "@/components/Submit";

export async function changePassword(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const pw = z.string().min(10).max(128).safeParse(form.get("password"));
  if (!pw.success) return { error: "Le mot de passe doit faire au moins 10 caractères." };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: pw.data });
  if (error) return { error: error.code === "weak_password" ? "Mot de passe trop faible." : error.code === "reauthentication_needed" ? "Reconnectez-vous puis réessayez." : "Modification impossible." };
  await audit({ userId: user.id, action: "account.password" });
  return { ok: "Mot de passe modifié." };
}

/** Démarre l'activation de la double authentification (application type Google Authenticator). */
export async function enrollTotp(): Promise<{ factorId: string; qr: string; secret: string } | { error: string }> {
  await requireUser();
  const supabase = await createClient();
  const { data: list } = await supabase.auth.mfa.listFactors();
  for (const f of list?.all ?? []) if (f.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: f.id });
  const { data, error } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "Ritournel" });
  if (error || !data) return { error: "Activation impossible pour le moment." };
  return { factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret };
}

export async function confirmTotp(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireUser();
  const factorId = String(form.get("factorId") || "");
  const code = String(form.get("code") || "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) return { error: "Le code fait 6 chiffres." };
  const supabase = await createClient();
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) return { error: "Code incorrect. Vérifiez l'heure de votre téléphone et réessayez." };
  await audit({ userId: user.id, action: "account.mfa_enabled" });
  revalidatePath("/app/compte");
  return { ok: "Double authentification activée." };
}
