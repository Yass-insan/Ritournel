"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { normalizePhone } from "@/lib/phone";
import { rememberCard } from "@/lib/cards";
import { clientIp } from "@/lib/audit";
import type { FormState } from "@/components/Submit";
import { keep } from "@/lib/form";

const schema = z.object({
  shop: z.uuid(),
  name: z.string().trim().min(1, "Indiquez votre prénom.").max(80),
  contact: z.string().trim().min(3, "Indiquez votre téléphone ou votre e-mail.").max(120),
  birthday: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  consent_sms: z.literal("on").optional(),
  consent_email: z.literal("on").optional(),
  rgpd: z.literal("on", { error: "Acceptez la politique de confidentialité pour créer votre carte." }),
  website: z.string().max(0).optional(), // piège à robots
});

export async function joinProgram(_: FormState, form: FormData): Promise<FormState> {
  const values = keep(form, "name", "contact", "birthday", "consent_sms", "consent_email", "rgpd");
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const v = parsed.data;
  const isEmail = v.contact.includes("@");
  const phone = isEmail ? null : normalizePhone(v.contact);
  const email = isEmail ? z.email().safeParse(v.contact).data ?? null : null;
  if (!phone && !email) return { error: "Ce numéro ou cet e-mail n'est pas valide.", values };

  const db = createAdminClient();
  const ip = await clientIp();
  const [{ data: okIp }, { data: okShop }] = await Promise.all([
    db.rpc("hit_rate_limit", { p_key: `join:ip:${ip}`, p_max: 10, p_window_seconds: 3600 }),
    db.rpc("hit_rate_limit", { p_key: `join:shop:${v.shop}`, p_max: 300, p_window_seconds: 3600 }),
  ]);
  if (!okIp || !okShop) return { error: "Trop d'inscriptions depuis cet appareil. Réessayez plus tard.", values };

  const { data, error } = await db.rpc("join_program", {
    p_shop: v.shop, p_name: v.name, p_phone: phone, p_email: email,
    p_consent_sms: v.consent_sms === "on" && !!phone, p_consent_email: v.consent_email === "on" && !!email,
    p_birthday: v.birthday || null,
  });
  if (error || !data) {
    if (error?.message.includes("shop_inactive")) return { error: "Ce programme de fidélité n'est pas disponible pour le moment.", values };
    return { error: "Inscription impossible pour le moment. Réessayez.", values };
  }
  const token = (data as { public_token: string }).public_token;
  await rememberCard(token);
  redirect(`/carte/${token}?nouvelle=1`);
}
