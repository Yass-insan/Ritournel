"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import type { FormState } from "@/components/Submit";
import { keep } from "@/lib/form";

const safeNext = (v: FormDataEntryValue | null) => {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/") && !s.startsWith("//") ? s : "/app";
};

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const values = keep(form, "email");
  const parsed = z.object({ email: z.email(), password: z.string().min(1) }).safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { error: "Indiquez votre e-mail et votre mot de passe.", values };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    if (error.code === "email_not_confirmed") return { error: "Confirmez d'abord votre adresse e-mail grâce au lien reçu.", values };
    if (error.status === 429) return { error: "Trop de tentatives. Patientez quelques minutes.", values };
    return { error: "E-mail ou mot de passe incorrect.", values };
  }
  // double authentification activée : on demande le code avant d'entrer
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal && aal.nextLevel === "aal2" && aal.currentLevel !== "aal2") redirect(`/connexion/code?suite=${encodeURIComponent(safeNext(form.get("next")))}`);
  redirect(safeNext(form.get("next")));
}

export async function sendMagicLink(_: FormState, form: FormData): Promise<FormState> {
  const email = z.email().safeParse(form.get("email"));
  if (!email.success) return { error: "Adresse e-mail invalide." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: email.data,
    options: { shouldCreateUser: false, emailRedirectTo: `${env.appUrl}/auth/confirm?next=${encodeURIComponent(safeNext(form.get("next")))}` },
  });
  if (error && error.status === 429) return { error: "Trop de demandes. Patientez quelques minutes." };
  // même réponse que le compte existe ou non, pour ne rien révéler
  return { ok: "Si un compte existe pour cette adresse, un lien de connexion vient de lui être envoyé." };
}

export async function verifyMfa(_: FormState, form: FormData): Promise<FormState> {
  const code = String(form.get("code") || "").replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) return { error: "Le code fait 6 chiffres." };
  const supabase = await createClient();
  const { data: factors } = await supabase.auth.mfa.listFactors();
  const totp = factors?.totp?.[0];
  if (!totp) redirect("/app");
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId: totp.id, code });
  if (error) return { error: "Code incorrect ou expiré." };
  redirect(safeNext(form.get("next")));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/connexion");
}
