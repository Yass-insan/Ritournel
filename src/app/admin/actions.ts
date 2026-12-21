"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { audit } from "@/lib/audit";

export async function setSuspended(form: FormData) {
  const admin = await requireAdmin();
  const id = z.uuid().parse(form.get("id"));
  const suspended = form.get("suspended") === "1";
  await createAdminClient().from("shops").update({ suspended }).eq("id", id);
  await audit({ shopId: id, userId: admin.id, action: suspended ? "admin.suspend" : "admin.unsuspend" });
  revalidatePath("/admin");
}
