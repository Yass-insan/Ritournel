import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { Client } from "pg";

/** URL d'un PostgreSQL jetable pour les tests (ex. postgres://postgres@localhost:54329/postgres). */
export const TEST_DB_URL = process.env.TEST_DATABASE_URL;

const root = join(__dirname, "..", "..", "supabase");

/** Recrée une base vide, applique l'imitation Supabase puis toutes les migrations. */
export async function freshDatabase(name = "rt_vitest"): Promise<Client> {
  const admin = new Client({ connectionString: TEST_DB_URL });
  await admin.connect();
  await admin.query(`drop database if exists ${name} with (force)`);
  await admin.query(`create database ${name}`);
  await admin.end();

  const url = new URL(TEST_DB_URL!);
  url.pathname = "/" + name;
  const db = new Client({ connectionString: url.toString() });
  await db.connect();
  await db.query(readFileSync(join(root, "tests", "supabase-stub.sql"), "utf8"));
  const migrations = readdirSync(join(root, "migrations")).filter((f) => f.endsWith(".sql")).sort();
  for (const m of migrations) await db.query(readFileSync(join(root, "migrations", m), "utf8"));
  return db;
}

/** Exécute fn en tant qu'utilisateur connecté (rôle authenticated + JWT simulé), puis revient en superutilisateur. */
export async function asUser<T>(db: Client, userId: string, fn: () => Promise<T>, claims: Record<string, unknown> = {}): Promise<T> {
  await db.query("begin");
  try {
    await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: userId, role: "authenticated", aal: "aal1", ...claims })]);
    await db.query("set local role authenticated");
    const out = await fn();
    await db.query("commit");
    return out;
  } catch (e) {
    await db.query("rollback");
    throw e;
  }
}

export async function asService<T>(db: Client, fn: () => Promise<T>): Promise<T> {
  await db.query("begin");
  try {
    await db.query("set local role service_role");
    const out = await fn();
    await db.query("commit");
    return out;
  } catch (e) {
    await db.query("rollback");
    throw e;
  }
}
