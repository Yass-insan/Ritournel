"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import type { FormState } from "@/components/Submit";
import { keep } from "@/lib/form";
import { getSettings } from "@/lib/admin";

const schema = z.object({
  full_name: z.string().trim().min(2, "Indiquez votre nom.").max(80),
  email: z.email("Adresse e-mail invalide."),
  password: z.string().min(10, "Le mot de passe doit faire au moins 10 caractères.").max(128),
  cgu: z.literal("on", { error: "Acceptez les conditions pour continuer." }),
});

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const values = keep(form, "full_name", "email", "cgu");
  if (!(await getSettings()).signup_open) return { error: "Les inscriptions sont fermées pour le moment.", values };
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { data: { full_name: parsed.data.full_name }, emailRedirectTo: `${env.appUrl}/auth/confirm?next=/app/bienvenue` },
  });
  if (error) {
    if (error.code === "weak_password") return { error: "Mot de passe trop faible ou trop courant. Choisissez-en un autre.", values };
    if (error.code === "email_address_invalid") return { error: "Cette adresse e-mail n'est pas acceptée. Utilisez une adresse réelle.", values };
    if (error.code === "user_already_exists" || error.code === "email_exists") return { error: "Un compte existe déjà avec cette adresse. Connectez-vous.", values };
    if (error.code === "over_email_send_rate_limit") return { error: "Trop d'e-mails envoyés pour l'instant. Réessayez dans une heure.", values };
    if (error.status === 429) return { error: "Trop de tentatives. Patientez quelques minutes.", values };
    console.error("signup_failed", error.code, error.status);
    return { error: "Inscription impossible pour le moment. Réessayez.", values };
  }
  // confirmation d'e-mail désactivée dans Supabase : le compte est ouvert tout de suite
  if (data.session) redirect("/app/bienvenue");
  return { ok: "C'est presque fini : ouvrez l'e-mail que nous venons de vous envoyer et cliquez sur le lien pour confirmer votre adresse." };
}
