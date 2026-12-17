import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres, { type Sql } from "postgres";
import { getServerEnv } from "@/lib/env";
import * as schema from "./schema";

export type AppDatabase = PostgresJsDatabase<typeof schema>;

declare global {
  var __vcPostgresSql: Sql | undefined;
  var __vcDrizzleDb: AppDatabase | undefined;
}

export function getSqlClient(): Sql {
  if (typeof window !== "undefined") {
    throw new Error("Database client cannot be accessed in browser code.");
  }

  if (!globalThis.__vcPostgresSql) {
    const env = getServerEnv();
    globalThis.__vcPostgresSql = postgres(env.DATABASE_URL, {
      max: env.DATABASE_POOL_MAX,
      ssl: env.DATABASE_SSL ? "require" : false,
      idle_timeout: 20,
      connect_timeout: 10,
      max_lifetime: 60 * 10,
      prepare: false, // Required for Supabase Transaction Pooler (PgBouncer/Supavisor)
      // Supavisor (transaction mode) does not handle pipelined queries reliably:
      // with many parallel queries postgres.js would pipeline them on a single
      // socket and the connection could desync and hang until the function timed out.
      max_pipeline: 1,
    });
  }

  return globalThis.__vcPostgresSql;
}

export function getDb(): AppDatabase {
  if (!globalThis.__vcDrizzleDb) {
    globalThis.__vcDrizzleDb = drizzle(getSqlClient(), { schema });
  }
  return globalThis.__vcDrizzleDb;
}

export async function checkDatabaseHealth(): Promise<{ ok: boolean; latencyMs: number }> {
  const start = performance.now();
  try {
    const sql = getSqlClient();
    await sql`SELECT 1`;
    return { ok: true, latencyMs: Math.round(performance.now() - start) };
  } catch {
    return { ok: false, latencyMs: Math.round(performance.now() - start) };
  }
}

export { schema };
