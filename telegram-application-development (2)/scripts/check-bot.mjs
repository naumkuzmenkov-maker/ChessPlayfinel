#!/usr/bin/env node
/**
 * Диагностика подключения приложения к Telegram-боту.
 *
 * Проверяет:
 *   1) TELEGRAM_BOT_TOKEN — через getMe (покажет имя бота и ссылку);
 *   2) webhook — getWebhookInfo (адрес, ошибки доставки, очередь);
 *   3) кнопку меню — getChatMenuButton;
 *   4) сервер приложения — отправляет синтетический initData, подписанный токеном,
 *      в /api/auth и смотрит, принимает ли его сервер (ok:true, mode:"telegram").
 *
 * Запуск:
 *   node scripts/check-bot.mjs
 *   node scripts/check-bot.mjs --url https://ваш-домен
 *
 * Переменные берутся из окружения или .env: TELEGRAM_BOT_TOKEN, APP_URL.
 */
import crypto from "node:crypto";
import { config } from "dotenv";

config();

const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
const args = process.argv.slice(2);
const urlIndex = args.indexOf("--url");
const appUrl = (
  urlIndex >= 0 ? args[urlIndex + 1] ?? "" : process.env.APP_URL?.trim() ?? ""
).replace(/\/$/, "");

const OK = "✔";
const BAD = "✖";
const WAIT = "…";

let problems = 0;

function good(text) {
  console.log(`  ${OK} ${text}`);
}

function bad(text) {
  problems += 1;
  console.log(`  ${BAD} ${text}`);
}

function info(text) {
  console.log(`  ${WAIT} ${text}`);
}

async function tg(method, payload) {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload ?? {}),
  });
  const data = await response.json().catch(() => ({ ok: false, description: "bad response" }));
  return { ok: response.ok && data.ok === true, result: data.result, description: data.description };
}

console.log("\n1. Токен бота");

if (!token) {
  bad("TELEGRAM_BOT_TOKEN не задан. Напишите @BotFather → /newbot и вставьте токен в .env");
  console.log("\nИтог: проверку выполнить нельзя.\n");
  process.exit(1);
}

const me = await tg("getMe");
if (!me.ok) {
  bad(`Токен отклонён Telegram: ${me.description ?? "unknown error"}`);
  console.log("\nИтог: проверьте токен от @BotFather.\n");
  process.exit(1);
}

good(`Бот найден: @${me.result.username} (${me.result.first_name})`);
if (me.result.can_join_groups === false) {
  info("Бот не может вступать в группы — для Mini App это нормально.");
}
console.log(`    Ссылка на бота: https://t.me/${me.result.username}`);

console.log("\n2. Webhook");

const hook = await tg("getWebhookInfo");
if (!hook.ok) {
  bad(`getWebhookInfo: ${hook.description ?? "unknown error"}`);
} else {
  const url = hook.result.url ?? "";
  const expected = appUrl ? `${appUrl}/api/telegram/webhook` : "";

  if (!url) {
    bad("Webhook не установлен — бот не будет отвечать на /start, /stats, /games.");
    console.log("    Запустите: node scripts/setup-bot.mjs");
  } else {
    good(`Webhook: ${url}`);
    if (expected && url !== expected) {
      bad(`Ожидался адрес ${expected} — возможно, APP_URL изменился. Переустановите webhook.`);
    }
    if (hook.result.last_error_message) {
      bad(`Последняя ошибка доставки: ${hook.result.last_error_message}`);
    } else {
      good("Ошибок доставки нет.");
    }
    if (hook.result.pending_update_count > 0) {
      info(`В очереди ${hook.result.pending_update_count} обновлений.`);
    }
    if (Array.isArray(hook.result.allowed_updates) && hook.result.allowed_updates.length > 0) {
      info(`allowed_updates: ${hook.result.allowed_updates.join(", ")}`);
    }
  }
}

console.log("\n3. Кнопка меню (Mini App)");

const menu = await tg("getChatMenuButton");
if (!menu.ok) {
  bad(`getChatMenuButton: ${menu.description ?? "unknown error"}`);
} else if (menu.result?.type === "web_app" && menu.result.web_app?.url) {
  good(`Кнопка «${menu.result.text ?? "Menu"}» открывает ${menu.result.web_app.url}`);
} else {
  bad("Кнопка меню не настроена — открыть приложение из чата не получится.");
  console.log("    Запустите: node scripts/setup-bot.mjs");
}

console.log("\n4. Сервер приложения");

if (!appUrl) {
  info("APP_URL не задан — пропускаю проверку. Добавьте APP_URL в .env или передайте --url.");
} else {
  try {
    const user = {
      id: 123456789,
      first_name: "Проверка",
      username: "check",
      language_code: "ru",
      is_premium: false,
    };
    const params = new URLSearchParams();
    params.set("auth_date", String(Math.floor(Date.now() / 1000)));
    params.set("query_id", "AAHdF6IQAAAAAN0XohDhrOrc");
    params.set("user", JSON.stringify(user));

    const dataCheckString = [...params.entries()]
      .map(([key, value]) => `${key}=${value}`)
      .sort()
      .join("\n");
    const secretKey = crypto.createHmac("sha256", "WebAppData").update(token).digest();
    const hash = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex");
    params.set("hash", hash);

    const response = await fetch(`${appUrl}/api/auth`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ initData: params.toString() }),
    });
    const payload = await response.json().catch(() => null);

    if (response.ok && payload?.ok && payload.mode === "telegram") {
      good(`Сервер принял подписанный initData (${appUrl}/api/auth) — вход через Telegram работает.`);
    } else if (payload?.error === "bot_token_missing") {
      bad("На сервере не задан TELEGRAM_BOT_TOKEN — подпись initData проверить нечем.");
    } else {
      bad(
        `Сервер не принял initData (${response.status}): ${payload?.message ?? payload?.error ?? "нет ответа"}`,
      );
    }

    const health = await fetch(`${appUrl}/api/health`).catch(() => null);
    if (health?.ok) good(`Приложение отвечает: ${appUrl}/api/health`);
    else bad(`Приложение недоступно по адресу ${appUrl}`);
  } catch (error) {
    bad(`Не удалось обратиться к ${appUrl}: ${error instanceof Error ? error.message : error}`);
  }
}

console.log("");
if (problems === 0) {
  console.log("Итог: всё настроено. Откройте чат с ботом и нажмите кнопку «Играть в шахматы».\n");
  process.exit(0);
}
console.log(`Итог: найдено проблем — ${problems}. Исправьте и запустите проверку снова.\n`);
process.exit(1);
