import {
  deleteStoredConfig,
  envToken,
  getBotStatus,
  resolveBotToken,
  saveConfig,
} from "@/lib/bot-config";
import { BOT_COMMANDS } from "@/lib/bot";
import { pollingStatus, startPolling, stopPolling } from "@/lib/bot-poller";
import { tgApi } from "@/lib/telegram";

export const dynamic = "force-dynamic";

const TOKEN_PATTERN = /^\d{6,}:[A-Za-z0-9_-]{30,}$/;

function requestOrigin(request: Request): string {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const forwardedProto = request.headers.get("x-forwarded-proto");
  if (forwardedHost) {
    return `${forwardedProto?.split(",")[0].trim() ?? "https"}://${forwardedHost.split(",")[0].trim()}`;
  }
  try {
    return new URL(request.url).origin;
  } catch {
    return "";
  }
}

/** GET — статус подключения бота. */
export async function GET(request: Request) {
  const status = await getBotStatus(requestOrigin(request));
  return Response.json({ ok: true, status, polling: pollingStatus() });
}

/**
 * POST — подключить бота: проверить токен, сохранить настройки,
 * поставить вебхук и кнопку меню (или включить long polling).
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "bad_json" }, { status: 400 });
  }

  const raw = body as { token?: unknown; appUrl?: unknown; mode?: unknown };
  const token = typeof raw.token === "string" ? raw.token.trim() : "";

  if (!TOKEN_PATTERN.test(token)) {
    return Response.json(
      {
        ok: false,
        error: "bad_token",
        message: "Токен должен выглядеть так: 1234567890:AAH... (получите его у @BotFather командой /newbot).",
      },
      { status: 400 },
    );
  }

  // 1. Проверяем токен у Telegram
  const me = await tgApi<{ username?: string; first_name?: string }>(token, "getMe");
  if (!me.ok) {
    const message =
      me.description === "Unauthorized"
        ? "Telegram отклонил токен. Скопируйте его из @BotFather ещё раз."
        : `Не удалось связаться с Telegram: ${me.description ?? "сеть недоступна"}`;
    return Response.json({ ok: false, error: "token_rejected", message }, { status: 400 });
  }

  const username = me.result?.username ?? null;
  const botName = me.result?.first_name ?? null;

  // 2. Адрес приложения
  const requestedUrl =
    typeof raw.appUrl === "string" && raw.appUrl.trim().length > 0
      ? raw.appUrl.trim().replace(/\/$/, "")
      : requestOrigin(request);

  let appUrl: string;
  try {
    const parsed = new URL(requestedUrl);
    if (parsed.protocol !== "https:") {
      return Response.json(
        {
          ok: false,
          error: "https_required",
          message: "Telegram открывает мини-приложения только по HTTPS — укажите адрес, начинающийся с https://",
        },
        { status: 400 },
      );
    }
    appUrl = parsed.origin;
  } catch {
    return Response.json(
      { ok: false, error: "bad_url", message: "Некорректный адрес приложения." },
      { status: 400 },
    );
  }

  const mode = raw.mode === "polling" ? "polling" : "webhook";

  // 3. Сохраняем настройки
  const saved = await saveConfig({ token, username, name: botName, appUrl, mode });
  const secret = saved.webhookSecret ?? null;

  // 4. Настраиваем бота в выбранном режиме
  let problem: string | null = null;

  if (mode === "polling") {
    stopPolling();
    const hook = await tgApi(token, "deleteWebhook", { drop_pending_updates: true });
    if (!hook.ok) {
      problem = `Не удалось снять вебхук: ${hook.description ?? "ошибка Telegram"}`;
    }
    await tgApi(token, "setMyCommands", { commands: BOT_COMMANDS });
    startPolling();
  } else {
    stopPolling();
    const webhookPayload: Record<string, unknown> = {
      url: `${appUrl}/api/telegram/webhook`,
      allowed_updates: ["message"],
      drop_pending_updates: true,
    };
    if (secret) webhookPayload.secret_token = secret;

    const hook = await tgApi(token, "setWebhook", webhookPayload);
    if (!hook.ok) {
      problem = `Вебхук не установлен: ${hook.description ?? "ошибка Telegram"}${
        hook.description?.includes("HTTPS") ? " — адрес должен быть публичным HTTPS" : ""
      }`;
    }

    const menu = await tgApi(token, "setChatMenuButton", {
      menu_button: {
        type: "web_app",
        text: "Играть в шахматы",
        web_app: { url: `${appUrl}/` },
      },
    });
    if (!menu.ok && !problem) {
      problem = `Кнопка меню не добавлена: ${menu.description ?? "ошибка Telegram"}`;
    }

    await tgApi(token, "setMyCommands", { commands: BOT_COMMANDS });
  }

  const status = await getBotStatus(appUrl);
  return Response.json({
    ok: !problem,
    problem,
    status,
    polling: pollingStatus(),
  });
}

/** DELETE — отключить бота: снять вебхук, остановить polling, забыть токен. */
export async function DELETE(request: Request) {
  if (envToken()) {
    return Response.json(
      {
        ok: false,
        error: "env_token",
        message: "Токен задан переменной окружения TELEGRAM_BOT_TOKEN — отключить его можно только в настройках окружения.",
      },
      { status: 409 },
    );
  }

  const { token } = await resolveBotToken();

  stopPolling();
  if (token) {
    await tgApi(token, "deleteWebhook", { drop_pending_updates: true });
    await tgApi(token, "setChatMenuButton", { menu_button: { type: "default" } });
    await tgApi(token, "deleteMyCommands");
  }

  await deleteStoredConfig();
  return Response.json({ ok: true, status: await getBotStatus(requestOrigin(request)) });
}
