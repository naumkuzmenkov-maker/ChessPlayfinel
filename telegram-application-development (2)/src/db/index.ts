import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim();

// На этапе сборки (next build) переменных окружения может ещё не быть —
// не падаем, а откладываем ошибку до первого запроса к базе.
const connectionString = databaseUrl ?? "postgresql://postgres:postgres@127.0.0.1:5432/app_db";

if (!databaseUrl && process.env.NEXT_PHASE !== "phase-production-build") {
  console.warn("[db] DATABASE_URL не задан — используется адрес по умолчанию.");
}

const globalForDb = globalThis as typeof globalThis & {
  __arenaNextJsPostgresqlPool?: Pool;
};

export const pool =
  globalForDb.__arenaNextJsPostgresqlPool ??
  new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 30_000,
  });

if (process.env.NODE_ENV !== "production") {
  globalForDb.__arenaNextJsPostgresqlPool = pool;
}

export const db = drizzle(pool);
