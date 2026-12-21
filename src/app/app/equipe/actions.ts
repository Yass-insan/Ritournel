"use server";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireShop, getUser } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { setDeviceSession } from "@/lib/session";
import { audit } from "@/lib/audit";
import type { FormState } from "@/components/Submit";

const WEAK = new Set(["0000", "1111", "1234", "4321", "2222", "3333", "4444", "5555", "6666", "7777", "8888", "9999", "1212", "0123"]);

export async function addStaff(_: FormState, form: FormData): Promise<FormState> {
  const { shop } = await requireShop({ owner: true });
  const p = z.object({ name: z.string().trim().min(1).max(40), role_label: z.string().trim().max(40).default("Vendeur"), pin: z.string().regex(/^\d{4}$/) })
    .safeParse({ name: form.get("name"), role_label: form.get("role_label") || "Vendeur", pin: form.get("pin") });
  if (!p.success) return { error: "Indiquez un prénom et un code à 4 chiffres." };
  if (WEAK.has(p.data.pin)) return { error: "Ce code est trop facile à deviner. Choisissez-en un autre." };
  const db = createAdminClient();
  const { count } = await db.from("staff").select("id", { count: "exact", head: true }).eq("shop_id", shop.id).eq("active", true);
  if ((count ?? 0) >= 10) return { error: "Vous avez atteint le nombre maximum d'employés actifs." };
  const { data, error } = await db.from("staff").insert({ shop_id: shop.id, name: p.data.name, role_label: p.data.role_label, pin_hash: await bcrypt.hash(p.data.pin, 10) }).select("id").single();
  if (error) return { error: "Ajout impossible. Réessayez." };
  await audit({ shopId: shop.id, userId: (await getUser())?.id, action: "staff.add", target: data.id });
  revalidatePath("/app/equipe");
  return { ok: `${p.data.name} peut maintenant ouvrir la caisse avec son code.` };
}

export async function toggleStaff(form: FormData) {
  const { shop } = await requireShop({ owner: true });
  const id = z.uuid().parse(form.get("id"));
  const active = form.get("active") === "1";
  await createAdminClient().from("staff").update({ active, failed_attempts: 0, locked_until: null }).eq("id", id).eq("shop_id", shop.id);
  await audit({ shopId: shop.id, userId: (await getUser())?.id, action: active ? "staff.enable" : "staff.disable", target: id });
  revalidatePath("/app/equipe");
}

export async function resetPin(_: FormState, form: FormData): Promise<FormState> {
  const { shop } = await requireShop({ owner: true });
  const id = z.uuid().safeParse(form.get("id"));
  const pin = String(form.get("pin") || "");
  if (!id.success || !/^\d{4}$/.test(pin) || WEAK.has(pin)) return { error: "Code invalide ou trop facile." };
  await createAdminClient().from("staff").update({ pin_hash: await bcrypt.hash(pin, 10), failed_attempts: 0, locked_until: null }).eq("id", id.data).eq("shop_id", shop.id);
  await audit({ shopId: shop.id, userId: (await getUser())?.id, action: "staff.reset_pin", target: id.data });
  return { ok: "Code modifié." };
}

/** Enregistre le navigateur actuel comme caisse du commerce. */
export async function registerDevice(form: FormData) {
  const { shop } = await requireShop({ owner: true });
  const user = await getUser();
  const name = String(form.get("name") || "Caisse").slice(0, 40) || "Caisse";
  const { data } = await createAdminClient().from("devices").insert({ shop_id: shop.id, name, created_by: user?.id }).select("id").single();
  if (!data) return;
  await setDeviceSession({ shopId: shop.id, deviceId: data.id });
  await audit({ shopId: shop.id, userId: user?.id, action: "device.register", target: data.id });
  revalidatePath("/app/equipe");
}

export async function revokeDevice(form: FormData) {
  const { shop } = await requireShop({ owner: true });
  const id = z.uuid().parse(form.get("id"));
  await createAdminClient().from("devices").update({ revoked_at: new Date().toISOString() }).eq("id", id).eq("shop_id", shop.id);
  await audit({ shopId: shop.id, userId: (await getUser())?.id, action: "device.revoke", target: id });
  revalidatePath("/app/equipe");
}
