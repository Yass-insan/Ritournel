"use server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import type { FormState } from "@/components/Submit";

const schema = z.object({
  full_name: z.string().trim().min(2, "Indiquez votre nom.").max(80),
  email: z.email("Adresse e-mail invalide."),
  password: z.string().min(10, "Le mot de passe doit faire au moins 10 caractères.").max(128),
  cgu: z.literal("on", { error: "Acceptez les conditions pour continuer." }),
});

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: { data: { full_name: parsed.data.full_name }, emailRedirectTo: `${env.appUrl}/auth/confirm?next=/app/bienvenue` },
  });
  if (error) {
    if (error.code === "weak_password") return { error: "Mot de passe trop faible ou trop courant. Choisissez-en un autre." };
    if (error.status === 429) return { error: "Trop de tentatives. Patientez quelques minutes." };
    return { error: "Inscription impossible pour le moment. Réessayez." };
  }
  return { ok: "C'est presque fini : ouvrez l'e-mail que nous venons de vous envoyer et cliquez sur le lien pour confirmer votre adresse." };
}
