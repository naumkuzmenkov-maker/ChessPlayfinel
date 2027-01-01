import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { telegramConfig, type TelegramConfigRow } from "@/db/schema";
import { tgApi, type TelegramChatMenuButton, type TelegramWebhookInfo } from "./telegram";

const CONFIG_ID = 1;

export function envToken(): string | null {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  return token ? token : null;
}

export function envAppUrl(): string | null {
  const url = process.env.APP_URL?.trim()?.replace(/\/$/, "");
  return url ? url : null;
}

export async function getStoredConfig(): Promise<TelegramConfigRow | null> {
  try {
    const rows = await db.select().from(telegramConfig).where(eq(telegramConfig.id, CONFIG_ID)).limit(1);
    return rows[0] ?? null;
  } catch {
    return null;
  }
}

export type ResolvedToken = { token: string | null; source: "env" | "db" | null };

/** Токен берётся из переменной окружения, иначе — из настроек, введённых в приложении. */
export async function resolveBotToken(): Promise<ResolvedToken> {
  const fromEnv = envToken();
  if (fromEnv) return { token: fromEnv, source: "env" };

  const stored = await getStoredConfig();
  if (stored?.botToken) return { token: stored.botToken, source: "db" };

  return { token: null, source: null };
}

export async function resolveAppUrl(fallbackOrigin?: string): Promise<string | null> {
  const fromEnv = envAppUrl();
  if (fromEnv) return fromEnv;

  const stored = await getStoredConfig();
  if (stored?.appUrl) return stored.appUrl.replace(/\/$/, "");

  if (fallbackOrigin) return fallbackOrigin.replace(/\/$/, "");
  return null;
}

export async function resolveWebhookSecret(): Promise<string | null> {
  const fromEnv = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
  if (fromEnv) return fromEnv;

  const stored = await getStoredConfig();
  return stored?.webhookSecret ?? null;
}

export type SaveConfigInput = {
  token: string;
  username: string | null;
  name: string | null;
  appUrl: string | null;
  mode: "webhook" | "polling";
};

export async function saveConfig(input: SaveConfigInput): Promise<TelegramConfigRow> {
  const existing = await getStoredConfig();
  const values = {
    botToken: input.token,
    botUsername: input.username,
    botName: input.name,
    appUrl: input.appUrl,
    webhookSecret: existing?.webhookSecret ?? randomUUID().replace(/-/g, ""),
    mode: input.mode,
    updatedAt: new Date(),
  };

  if (existing) {
    const [updated] = await db
      .update(telegramConfig)
      .set(values)
      .where(eq(telegramConfig.id, CONFIG_ID))
      .returning();
    return updated;
  }

  const [created] = await db.insert(telegramConfig).values({ id: CONFIG_ID, ...values }).returning();
  return created;
}

export async function deleteStoredConfig(): Promise<void> {
  await db.delete(telegramConfig).where(eq(telegramConfig.id, CONFIG_ID));
}

export function maskToken(token: string): string {
  const [id, secret] = token.split(":");
  if (!secret) return "••••••";
  return `${id}:${"•".repeat(Math.max(4, Math.min(10, secret.length - 4)))}${secret.slice(-4)}`;
}

export type BotStatus = {
  configured: boolean;
  source: "env" | "db" | null;
  mode: "webhook" | "polling";
  botUsername: string | null;
  botName: string | null;
  botLink: string | null;
  appUrl: string | null;
  webhookUrl: string | null;
  webhookOk: boolean;
  webhookError: string | null;
  pendingUpdates: number;
  menuButton: { type: string; text: string | null; url: string | null } | null;
  commandsCount: number | null;
  tokenMasked: string | null;
  problem: string | null;
};

/** Собирает статус подключения: настройки из БД + живые запросы к Bot API. */
export async function getBotStatus(fallbackOrigin?: string): Promise<BotStatus> {
  const { token, source } = await resolveBotToken();
  const stored = await getStoredConfig();
  const appUrl = await resolveAppUrl(fallbackOrigin);
  const mode: "webhook" | "polling" = stored?.mode === "polling" ? "polling" : "webhook";

  const base: BotStatus = {
    configured: Boolean(token),
    source,
    mode,
    botUsername: stored?.botUsername ?? null,
    botName: stored?.botName ?? null,
    botLink: stored?.botUsername ? `https://t.me/${stored.botUsername}` : null,
    appUrl,
    webhookUrl: null,
    webhookOk: false,
    webhookError: null,
    pendingUpdates: 0,
    menuButton: null,
    commandsCount: null,
    tokenMasked: token ? maskToken(token) : null,
    problem: token ? null : "Токен бота не задан: приложение работает в демо-режиме.",
  };

  if (!token) return base;

  const me = await tgApi<{ username?: string; first_name?: string }>(token, "getMe");
  if (!me.ok) {
    return {
      ...base,
      configured: false,
      problem:
        me.description === "Unauthorized"
          ? "Telegram отклонил токен (Unauthorized). Проверьте токен от @BotFather."
          : `Не удалось проверить токен: ${me.description ?? "нет связи с Telegram"}`,
    };
  }

  base.botUsername = me.result?.username ?? base.botUsername;
  base.botName = me.result?.first_name ?? base.botName;
  base.botLink = base.botUsername ? `https://t.me/${base.botUsername}` : null;

  const [hook, menu, commands] = await Promise.all([
    tgApi<TelegramWebhookInfo>(token, "getWebhookInfo"),
    tgApi<TelegramChatMenuButton>(token, "getChatMenuButton"),
    tgApi<unknown[]>(token, "getMyCommands"),
  ]);

  if (hook.ok && hook.result) {
    base.webhookUrl = hook.result.url || null;
    base.webhookError = hook.result.last_error_message || null;
    base.pendingUpdates = hook.result.pending_update_count ?? 0;
    base.webhookOk = Boolean(hook.result.url) && !hook.result.last_error_message;
  }

  if (menu.ok && menu.result) {
    base.menuButton = {
      type: menu.result.type ?? "default",
      text: menu.result.text ?? null,
      url: menu.result.web_app?.url ?? null,
    };
  }

  if (commands.ok && Array.isArray(commands.result)) {
    base.commandsCount = commands.result.length;
  }

  return base;
}
