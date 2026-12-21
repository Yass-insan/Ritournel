"use server";
import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getCurrentShop, requireUser } from "@/lib/auth";
import { slugify } from "@/lib/slug";
import { trade, TRADES } from "@/lib/trades";
import type { FormState } from "@/components/Submit";
import { keep } from "@/lib/form";

const schema = z.object({
  name: z.string().trim().min(2, "Le nom du commerce est trop court.").max(80),
  trade: z.enum(TRADES.map((t) => t.k) as [string, ...string[]]),
  address: z.string().trim().max(200).optional().default(""),
  interval: z.enum(["month", "year"]).default("year"),
});

export async function createShop(_: FormState, form: FormData): Promise<FormState> {
  const values = keep(form, "name", "trade", "address", "interval");
  await requireUser();
  if (await getCurrentShop()) redirect("/app");
  const parsed = schema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message, values };
  const t = trade(parsed.data.trade);
  const supabase = await createClient();

  const base = slugify(parsed.data.name).padEnd(3, "0");
  let shopId: string | null = null;
  for (let i = 0; i < 4 && !shopId; i++) {
    const slug = i === 0 ? base : `${base.slice(0, 40)}-${randomBytes(2).toString("hex")}`;
    const { data, error } = await supabase.rpc("create_shop", {
      p_name: parsed.data.name, p_slug: slug, p_trade: t.k, p_mechanic: t.mechanic,
      p_goal: t.goal, p_reward: t.reward, p_welcome: t.welcome, p_interval: parsed.data.interval,
    });
    if (!error) shopId = data as string;
    else if (error.code !== "23505") return { error: "Création impossible pour le moment. Réessayez.", values };
  }
  if (!shopId) return { error: "Création impossible pour le moment. Réessayez.", values };

  await supabase.from("shops").update({
    address: parsed.data.address, color_bg: t.colors[0], color_fg: t.colors[1], color_accent: t.colors[2],
  }).eq("id", shopId);
  redirect("/app/abonnement?bienvenue=1");
}
