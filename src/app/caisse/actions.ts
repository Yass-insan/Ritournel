"use server";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { clearDeviceSession, clearStaffSession, getDeviceSession, setStaffSession } from "@/lib/session";
import type { FormState } from "@/components/Submit";

const MAX_FAILS = 5;
const LOCK_MINUTES = 15;

/** Connexion d'un employé sur un appareil de caisse enregistré. */
export async function staffLogin(_: FormState, form: FormData): Promise<FormState> {
  const device = await getDeviceSession();
  if (!device) return { error: "Cet appareil n'est pas enregistré comme caisse." };
  const parsed = z.object({ staff: z.uuid(), pin: z.string().regex(/^\d{4}$/) }).safeParse({ staff: form.get("staff"), pin: form.get("pin") });
  if (!parsed.success) return { error: "Code incorrect." };

  const db = createAdminClient();
  const { data: dev } = await db.from("devices").select("revoked_at").eq("id", device.deviceId).eq("shop_id", device.shopId).maybeSingle();
  if (!dev || dev.revoked_at) { await clearDeviceSession(); return { error: "Cet appareil a été retiré de la caisse par le gérant." }; }

  const { data: okRate } = await db.rpc("hit_rate_limit", { p_key: `pin:device:${device.deviceId}`, p_max: 20, p_window_seconds: 600 });
  if (!okRate) return { error: "Trop de tentatives sur cet appareil. Patientez 10 minutes." };

  const { data: staff } = await db.from("staff").select("id, name, pin_hash, active, failed_attempts, locked_until").eq("id", parsed.data.staff).eq("shop_id", device.shopId).maybeSingle();
  if (!staff || !staff.active) return { error: "Profil indisponible." };
  if (staff.locked_until && new Date(staff.locked_until) > new Date()) return { error: `Profil bloqué après trop d'erreurs. Réessayez dans ${LOCK_MINUTES} minutes ou demandez au gérant.` };

  const ok = await bcrypt.compare(parsed.data.pin, staff.pin_hash);
  if (!ok) {
    const fails = staff.failed_attempts + 1;
    await db.from("staff").update({ failed_attempts: fails, locked_until: fails >= MAX_FAILS ? new Date(Date.now() + LOCK_MINUTES * 60000).toISOString() : null }).eq("id", staff.id);
    if (fails >= MAX_FAILS) await db.from("audit_log").insert({ shop_id: device.shopId, actor_staff_id: staff.id, action: "staff.locked" });
    return { error: "Code incorrect." };
  }
  await db.from("staff").update({ failed_attempts: 0, locked_until: null }).eq("id", staff.id);
  await db.from("devices").update({ last_seen_at: new Date().toISOString() }).eq("id", device.deviceId);
  await setStaffSession({ shopId: device.shopId, deviceId: device.deviceId, staffId: staff.id, staffName: staff.name });
  redirect("/caisse");
}

export async function staffLogout() {
  await clearStaffSession();
  redirect("/caisse");
}
