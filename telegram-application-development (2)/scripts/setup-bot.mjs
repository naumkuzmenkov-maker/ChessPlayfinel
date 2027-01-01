#!/usr/bin/env node
/**
 * Настройка Telegram-бота для мини-приложения.
 *
 * Что делает:
 *   1) setWebhook  — бот начинает отвечать на /start, /stats, /games;
 *   2) setChatMenuButton — добавляет кнопку «Играть в шахматы», открывающую Mini App.
 *
 * Запуск:
 *   TELEGRAM_BOT_TOKEN=123456:AA... APP_URL=https://ваш-домен node scripts/setup-bot.mjs
 *   node scripts/setup-bot.mjs --check      # только показать текущее состояние
 *
 * Переменные можно положить в .env — скрипт их подхватит.
 */
import { config } from "dotenv";

config();

const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
const appUrl = process.env.APP_URL?.trim()?.replace(/\/$/, "");
const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
const checkOnly = process.argv.includes("--check");

function fail(message) {
  console.error(`✖ ${message}`);
  process.exit(1);
}

if (!token) {
  fail("Не задан TELEGRAM_BOT_TOKEN. Получите токен у @BotFather и добавьте его в .env");
}

if (!checkOnly) {
  if (!appUrl) {
    fail("Не задан APP_URL — публичный https-адрес приложения (например, https://example.com)");
  }
  if (!appUrl.startsWith("https://")) {
    fail("APP_URL должен начинаться с https:// — Telegram открывает Mini App только по HTTPS");
  }
}

async function call(method, payload) {
  const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload ?? {}),
  });
  const data = await response.json().catch(() => ({ ok: false, description: "bad response" }));
  return { ok: response.ok && data.ok === true, data };
}

if (checkOnly) {
  const webhook = await call("getWebhookInfo", {});
  const menu = await call("getChatMenuButton", {});
  console.log("Webhook:", JSON.stringify(webhook.data.result ?? webhook.data, null, 2));
  console.log("Menu button:", JSON.stringify(menu.data.result ?? menu.data, null, 2));
  process.exit(0);
}

// 1. Webhook
const webhookPayload = {
  url: `${appUrl}/api/telegram/webhook`,
  allowed_updates: ["message"],
  drop_pending_updates: true,
};
if (secret) webhookPayload.secret_token = secret;

const webhook = await call("setWebhook", webhookPayload);
if (!webhook.ok) {
  fail(`setWebhook: ${webhook.data.description ?? JSON.stringify(webhook.data)}`);
}
console.log(`✔ Webhook установлен: ${webhookPayload.url}`);

// 2. Кнопка меню в чате с ботом
const menu = await call("setChatMenuButton", {
  menu_button: {
    type: "web_app",
    text: "Играть в шахматы",
    web_app: { url: `${appUrl}/` },
  },
});
if (!menu.ok) {
  fail(`setChatMenuButton: ${menu.data.description ?? JSON.stringify(menu.data)}`);
}
console.log("✔ Кнопка меню добавлена: «Играть в шахматы»");

console.log("\nГотово! Откройте чат с ботом и нажмите кнопку меню — приложение запустится внутри Telegram.");
console.log("Команды бота: /start, /stats, /games.");
