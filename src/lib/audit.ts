import "server-only";
import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/admin";

/** Journal des actions sensibles (ajout seul). */
export async function audit(entry: {
  shopId?: string | null;
  userId?: string | null;
  staffId?: string | null;
  action: string;
  target?: string;
  details?: Record<string, unknown>;
}) {
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
  await createAdminClient().from("audit_log").insert({
    shop_id: entry.shopId ?? null,
    actor_user_id: entry.userId ?? null,
    actor_staff_id: entry.staffId ?? null,
    action: entry.action,
    target: entry.target ?? null,
    details: entry.details ?? {},
    ip,
  });
}

export async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || "inconnue";
}
