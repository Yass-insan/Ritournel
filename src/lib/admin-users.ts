import "server-only";
import type { User } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";

/** Tous les comptes (jusqu'à 5 000), pour retrouver l'e-mail des gérants. */
export async function allUsers(): Promise<User[]> {
  const db = createAdminClient();
  const out: User[] = [];
  for (let page = 1; page <= 5; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: 1000 });
    if (error || !data) break;
    out.push(...data.users);
    if (data.users.length < 1000) break;
  }
  return out;
}

/** Associe chaque commerce à l'e-mail de son gérant. */
export async function ownersByShop(): Promise<Map<string, { email: string; userId: string }>> {
  const db = createAdminClient();
  const [{ data: members }, users] = await Promise.all([
    db.from("shop_members").select("shop_id, user_id, role").eq("role", "owner"),
    allUsers(),
  ]);
  const emails = new Map(users.map((u) => [u.id, u.email ?? ""]));
  return new Map((members ?? []).map((m) => [m.shop_id as string, { email: emails.get(m.user_id as string) ?? "", userId: m.user_id as string }]));
}
