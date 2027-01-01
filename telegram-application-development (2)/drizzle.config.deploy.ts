import "dotenv/config";
import { defineConfig } from "drizzle-kit";

/**
 * Конфиг Drizzle для деплоя: берёт адрес базы из переменной DATABASE_URL.
 * Локальный drizzle.config.json (с адресом песочницы) не трогаем.
 *
 * Применить схему:  npx drizzle-kit push --config drizzle.config.deploy.ts
 */
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:5432/app_db",
  },
  strict: false,
});
