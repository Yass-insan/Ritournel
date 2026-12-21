"use server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { env } from "@/lib/env";
import type { FormState } from "@/components/Submit";

export async function requestReset(_: FormState, form: FormData): Promise<FormState> {
  const email = z.email().safeParse(form.get("email"));
  if (!email.success) return { error: "Adresse e-mail invalide." };
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(email.data, { redirectTo: `${env.appUrl}/auth/confirm?next=/app/compte` });
  return { ok: "Si un compte existe pour cette adresse, un lien vient de lui être envoyé." };
}
