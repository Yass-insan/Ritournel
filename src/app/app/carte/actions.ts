"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireShop, getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { audit } from "@/lib/audit";
import type { FormState } from "@/components/Submit";

const color = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const schema = z.object({
  name: z.string().trim().min(2).max(80),
  address: z.string().trim().max(200),
  mechanic: z.enum(["stamps", "points", "cashback", "sub"]),
  goal: z.coerce.number().int().min(1).max(1000),
  reward: z.string().trim().min(1).max(120),
  welcome_gift: z.string().trim().max(120),
  min_amount: z.coerce.number().min(0).max(10000),
  cashback_percent: z.coerce.number().min(0).max(50),
  min_interval_minutes: z.coerce.number().int().min(0).max(1440),
  color_bg: color, color_fg: color, color_accent: color,
});

export async function saveCard(_: FormState, form: FormData): Promise<FormState> {
  const { shop } = await requireShop({ owner: true });
  const p = schema.safeParse(Object.fromEntries(form));
  if (!p.success) return { error: "Vérifiez les champs : " + p.error.issues[0].path.join(".") };
  const { min_amount, ...rest } = p.data;
  if (rest.mechanic === "stamps" && rest.goal > 30) return { error: "Une carte à tampons compte 30 cases au maximum." };
  const supabase = await createClient();
  const { error } = await supabase.from("shops").update({ ...rest, min_amount_cents: Math.round(min_amount * 100) }).eq("id", shop.id);
  if (error) return { error: "Enregistrement impossible. Réessayez." };
  if (rest.mechanic !== shop.mechanic || rest.goal !== shop.goal) await audit({ shopId: shop.id, userId: (await getUser())?.id, action: "program.change", details: { from: { m: shop.mechanic, g: shop.goal }, to: { m: rest.mechanic, g: rest.goal } } });
  revalidatePath("/app", "layout");
  return { ok: "Carte enregistrée. Vos clients voient la nouvelle version dès l'ouverture de leur carte." };
}
