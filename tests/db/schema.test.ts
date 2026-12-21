import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Client } from "pg";
import { TEST_DB_URL, asService, asUser, freshDatabase } from "./helpers";

const run = TEST_DB_URL ? describe : describe.skip;

run("base de données : cloisonnement et règles métier", () => {
  let db: Client;
  let alice: string, bob: string;
  let shopA: string, shopB: string;
  let cardA: string;

  beforeAll(async () => {
    db = await freshDatabase();
    const u = await db.query(
      "insert into auth.users (email, raw_user_meta_data) values ('alice@ex.fr', '{\"full_name\":\"Alice\"}'), ('bob@ex.fr', '{}') returning id",
    );
    [alice, bob] = u.rows.map((r) => r.id);
    shopA = await asUser(db, alice, async () =>
      (await db.query("select public.create_shop('Boulangerie Lune','boulangerie-lune','boulangerie','stamps',3,'Une viennoiserie offerte','Un café','year') as id")).rows[0].id,
    );
    shopB = await asUser(db, bob, async () =>
      (await db.query("select public.create_shop('Café Bob','cafe-bob','cafe','points',100,'Un café offert','','month') as id")).rows[0].id,
    );
    // les commerces sont activés par le webhook Stripe : on simule l'essai gratuit
    await db.query("update public.shops set subscription_status = 'trialing'");
    cardA = await asService(db, async () =>
      (await db.query("select (public.join_program($1,'Léa B.','+33612345678',null,true,false)).id as id", [shopA])).rows[0].id,
    );
    await asService(db, () => db.query("select public.join_program($1,'Hugo D.',null,'hugo@ex.fr',false,true)", [shopB]));
  }, 30000);

  afterAll(async () => db?.end());

  it("crée le profil automatiquement à l'inscription", async () => {
    const r = await db.query("select full_name, is_admin from public.profiles where id = $1", [alice]);
    expect(r.rows[0]).toEqual({ full_name: "Alice", is_admin: false });
  });

  it("un commerçant ne voit jamais les clients d'un autre", async () => {
    const seen = await asUser(db, alice, async () => (await db.query("select name from public.customers")).rows.map((r) => r.name));
    expect(seen).toEqual(["Léa B."]);
    const shops = await asUser(db, alice, async () => (await db.query("select id from public.shops")).rows.map((r) => r.id));
    expect(shops).toEqual([shopA]);
    const bobCards = await asUser(db, bob, async () => (await db.query("select id from public.cards where id = $1", [cardA])).rows);
    expect(bobCards).toHaveLength(0);
  });

  it("un commerçant ne peut pas modifier le commerce d'un autre", async () => {
    const r = await asUser(db, bob, async () => db.query("update public.shops set name = 'Piraté' where id = $1", [shopA]));
    expect(r.rowCount).toBe(0);
  });

  it("un commerçant ne peut pas changer lui-même son abonnement", async () => {
    await expect(
      asUser(db, alice, () => db.query("update public.shops set subscription_status = 'active' where id = $1", [shopA])),
    ).rejects.toThrow(/permission denied/);
  });

  it("un utilisateur ne peut pas se nommer admin", async () => {
    await expect(asUser(db, alice, () => db.query("update public.profiles set is_admin = true where id = $1", [alice]))).rejects.toThrow();
    const r = await db.query("select is_admin from public.profiles where id = $1", [alice]);
    expect(r.rows[0].is_admin).toBe(false);
  });

  it("le code des employés ne sort jamais vers le navigateur", async () => {
    await db.query("insert into public.staff (shop_id, name, pin_hash) values ($1, 'Karim', 'hash-secret')", [shopA]);
    const ok = await asUser(db, alice, async () => (await db.query("select name from public.staff")).rows);
    expect(ok).toEqual([{ name: "Karim" }]);
    await expect(asUser(db, alice, () => db.query("select pin_hash from public.staff"))).rejects.toThrow(/permission denied/);
  });

  it("les fonctions de caisse sont réservées au serveur", async () => {
    await expect(
      asUser(db, alice, () => db.query("select public.record_visit($1, $2, 500, 'manual')", [shopA, cardA])),
    ).rejects.toThrow(/permission denied/);
  });

  it("ajoute un tampon, refuse un doublon immédiat, puis donne la récompense", async () => {
    const visit = (force = false) =>
      asService(db, async () => (await db.query("select * from public.record_visit($1,$2,500,'qr',null,null,null,$3)", [shopA, cardA, force])).rows[0]);
    const first = await visit();
    expect(first.stamps).toBe(1);
    await expect(visit()).rejects.toThrow(/too_soon/);
    await visit(true);
    const third = await visit(true);
    expect(third.stamps).toBe(3);
    expect(third.visits).toBe(3);
    const after = await asService(db, async () => (await db.query("select * from public.redeem($1,$2)", [shopA, cardA])).rows[0]);
    expect(after.stamps).toBe(0);
    expect(after.rewards_redeemed).toBe(1);
    await expect(asService(db, () => db.query("select public.redeem($1,$2)", [shopA, cardA]))).rejects.toThrow(/not_enough/);
    const forced = await db.query("select count(*)::int as n from public.audit_log where action = 'visit.force'");
    expect(forced.rows[0].n).toBe(2);
  });

  it("refuse une carte d'un autre commerce", async () => {
    await expect(
      asService(db, () => db.query("select public.record_visit($1,$2,500,'qr')", [shopB, cardA])),
    ).rejects.toThrow(/card_not_found/);
  });

  it("calcule les points selon le montant", async () => {
    const card = (await db.query("select c.id from public.cards c where c.shop_id = $1", [shopB])).rows[0].id;
    const r = await asService(db, async () => (await db.query("select * from public.record_visit($1,$2,2350,'qr')", [shopB, card])).rows[0]);
    expect(r.points).toBe(23);
  });

  it("bloque un commerce suspendu ou sans abonnement", async () => {
    await db.query("update public.shops set subscription_status = 'canceled' where id = $1", [shopB]);
    const card = (await db.query("select id from public.cards where shop_id = $1", [shopB])).rows[0].id;
    await expect(asService(db, () => db.query("select public.record_visit($1,$2,100,'qr',null,null,null,true)", [shopB, card]))).rejects.toThrow(/shop_inactive/);
    await db.query("update public.shops set subscription_status = 'trialing' where id = $1", [shopB]);
  });

  it("retrouve la carte existante si le client se réinscrit", async () => {
    const again = await asService(db, async () => (await db.query("select (public.join_program($1,'Léa','+33612345678',null,false,false)).id as id", [shopA])).rows[0].id);
    expect(again).toBe(cardA);
  });

  it("le journal est en ajout seul", async () => {
    await expect(db.query("delete from public.audit_log")).rejects.toThrow(/ajout seul/);
  });

  it("limite le nombre de tentatives", async () => {
    const hit = async () => (await asService(db, () => db.query("select public.hit_rate_limit('pin:test', 3, 60) as ok"))).rows[0].ok;
    expect([await hit(), await hit(), await hit(), await hit()]).toEqual([true, true, true, false]);
  });

  it("l'admin doit avoir validé la double authentification", async () => {
    await db.query("update public.profiles set is_admin = true where id = $1", [bob]);
    const aal1 = await asUser(db, bob, async () => (await db.query("select count(*)::int as n from public.shops")).rows[0].n);
    const aal2 = await asUser(db, bob, async () => (await db.query("select count(*)::int as n from public.shops")).rows[0].n, { aal: "aal2" });
    expect(aal1).toBe(1);
    expect(aal2).toBe(2);
  });
});

run("base de données : tableau de bord", () => {
  it("renvoie les indicateurs au commerçant et refuse les autres", async () => {
    const db = await freshDatabase("rt_vitest_dash");
    const [a, b] = (await db.query("insert into auth.users (email) values ('a@ex.fr'), ('b@ex.fr') returning id")).rows.map((r) => r.id);
    const shop = await asUser(db, a, async () => (await db.query("select public.create_shop('Lune','lune','boulangerie','stamps',10,'Un croissant','','year') as id")).rows[0].id);
    await db.query("update public.shops set subscription_status = 'active'");
    const card = await asService(db, async () => (await db.query("select (public.join_program($1,'Léa','+33600000001',null,false,false)).id as id", [shop])).rows[0].id);
    await asService(db, () => db.query("select public.record_visit($1,$2,450,'qr')", [shop, card]));
    const stats = await asUser(db, a, async () => (await db.query("select public.shop_dashboard($1) as s", [shop])).rows[0].s);
    expect(stats.customers).toBe(1);
    expect(stats.visits_30).toBe(1);
    expect(stats.returning_revenue_30).toBe(0);
    await expect(asUser(db, b, () => db.query("select public.shop_dashboard($1)", [shop]))).rejects.toThrow(/forbidden/);
    await db.end();
  });
});
