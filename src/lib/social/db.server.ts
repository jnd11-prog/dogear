import { Pool } from "pg";
import { SCHEMA, SCHEMA_VERSION } from "./schema";
import type { Db } from "./store";

let pool: Pool | undefined;
let ready: Promise<void> | undefined;

/** False until a Postgres database is connected to the project. The rest of dogear works without one. */
export const configured = () => Boolean(process.env["DATABASE_URL"]);

export function getPool() {
  pool ??= new Pool({
    connectionString: process.env["DATABASE_URL"],
    max: 5,
    idleTimeoutMillis: 5000,
    connectionTimeoutMillis: 10_000,
  });
  return pool;
}

async function migrate(p: Pool) {
  const table = await p.query("select to_regclass('dogear_schema') is not null as there");
  if (table.rows[0].there) {
    const done = await p.query("select 1 from dogear_schema where version >= $1", [SCHEMA_VERSION]);
    if (done.rowCount) return;
  }
  const c = await p.connect();
  try {
    await c.query("begin");
    // Two new servers can start at once. The second waits here, then finds nothing left to do.
    await c.query("select pg_advisory_xact_lock(710421)");
    await c.query("create table if not exists dogear_schema (version integer primary key)");
    await c.query(SCHEMA);
    await c.query("insert into dogear_schema values ($1) on conflict do nothing", [SCHEMA_VERSION]);
    await c.query("commit");
  } catch (e) {
    await c.query("rollback");
    throw e;
  } finally {
    c.release();
  }
}

export async function prepared() {
  ready ??= migrate(getPool()).catch((e: unknown) => {
    ready = undefined;
    throw e;
  });
  await ready;
}

export const db: Db = async (sql, params = []) => (await getPool().query(sql, params)).rows;
