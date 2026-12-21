"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireShop, getUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { audit } from "@/lib/audit";

export async function saveNote(form: FormData) {
  const { shop } = await requireShop();
  const id = z.uuid().parse(form.get("id"));
  const note = String(form.get("note") || "").slice(0, 1000);
  const supabase = await createClient();
  await supabase.from("customers").update({ note }).eq("id", id).eq("shop_id", shop.id);
  revalidatePath(`/app/clients/${id}`);
}

/** Droit à l'effacement (RGPD) : supprime le client, sa carte et son historique. */
export async function deleteCustomer(form: FormData) {
  const { shop } = await requireShop({ owner: true });
  const id = z.uuid().parse(form.get("id"));
  if (form.get("confirm") !== "SUPPRIMER") redirect(`/app/clients/${id}?erreur=confirmation`);
  const { data } = await createAdminClient().from("customers").delete().eq("id", id).eq("shop_id", shop.id).select("id");
  if (data?.length) await audit({ shopId: shop.id, userId: (await getUser())?.id, action: "customer.delete", target: id });
  redirect("/app/clients");
}
