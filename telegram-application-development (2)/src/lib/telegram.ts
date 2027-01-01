import crypto from "node:crypto";

export type TelegramUserPayload = {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
  language_code?: string;
  is_premium?: boolean;
};

export type InitDataCheck =
  | { ok: true; user: TelegramUserPayload; authDate: number; startParam: string | null }
  | { ok: false; reason: string };

export type TelegramWebhookInfo = {
  url?: string;
  pending_update_count?: number;
  last_error_date?: number;
  last_error_message?: string;
};

export type TelegramChatMenuButton = {
  type?: string;
  text?: string;
  web_app?: { url?: string };
};

export type TelegramUpdate = {
  update_id?: number;
  message?: {
    text?: string;
    chat?: { id?: number };
    from?: { id?: number; first_name?: string; username?: string };
  };
};

export type TelegramApiResult<T> = {
  ok: boolean;
  result?: T;
  description?: string;
  error_code?: number;
};

/**
 * Проверка подписи initData по алгоритму из документации Telegram:
 * https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app
 *
 * secret_key = HMAC_SHA256(key="WebAppData", data=bot_token)
 * hash       = HMAC_SHA256(key=secret_key, data=data_check_string)
 */
export function verifyInitData(initData: string, botToken: string, maxAgeSeconds = 60 * 60 * 24): InitDataCheck {
  if (!initData) return { ok: false, reason: "empty" };

  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  if (!hash) return { ok: false, reason: "no_hash" };

  params.delete("hash");
  const dataCheckString = [...params.entries()]
    .map(([key, value]) => `${key}=${value}`)
    .sort()
    .join("\n");

  const secretKey = crypto.createHmac("sha256", "WebAppData").update(botToken).digest();
  const computed = crypto.createHmac("sha256", secretKey).update(dataCheckString).digest("hex");

  const expected = Buffer.from(computed, "utf8");
  const received = Buffer.from(hash, "utf8");
  if (expected.length !== received.length || !crypto.timingSafeEqual(expected, received)) {
    return { ok: false, reason: "bad_signature" };
  }

  const authDate = Number(params.get("auth_date") ?? 0);
  if (!Number.isFinite(authDate) || authDate <= 0) return { ok: false, reason: "no_auth_date" };
  if (Date.now() / 1000 - authDate > maxAgeSeconds) return { ok: false, reason: "expired" };

  const rawUser = params.get("user");
  if (!rawUser) return { ok: false, reason: "no_user" };

  try {
    const parsed = JSON.parse(rawUser) as TelegramUserPayload;
    if (typeof parsed?.id !== "number") return { ok: false, reason: "bad_user" };
    return { ok: true, user: parsed, authDate, startParam: params.get("start_param") };
  } catch {
    return { ok: false, reason: "bad_user_json" };
  }
}

/** Универсальный вызов Bot API. Сетевые ошибки возвращаются как ok:false. */
export async function tgApi<T = unknown>(
  token: string,
  method: string,
  payload?: Record<string, unknown>,
  options?: { timeoutMs?: number },
): Promise<TelegramApiResult<T>> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options?.timeoutMs ?? 8000);

  try {
    const response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload ?? {}),
      signal: controller.signal,
    });
    const data = (await response.json().catch(() => null)) as TelegramApiResult<T> | null;
    if (!data) return { ok: false, description: "bad_response" };
    return data;
  } catch (error) {
    return {
      ok: false,
      description: error instanceof Error && error.name === "AbortError" ? "timeout" : "network_error",
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function sendTelegramMessage(
  chatId: number | string,
  text: string,
  options?: { url?: string; buttonText?: string; token?: string },
): Promise<boolean> {
  let token = options?.token ?? process.env.TELEGRAM_BOT_TOKEN?.trim() ?? null;

  if (!token) {
    // Токен мог быть введён через интерфейс приложения — читаем из настроек.
    const { resolveBotToken } = await import("./bot-config");
    token = (await resolveBotToken()).token;
  }
  if (!token) return false;

  const body: Record<string, unknown> = {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
  };

  if (options?.url) {
    body.reply_markup = {
      inline_keyboard: [
        [{ text: options.buttonText ?? "Открыть приложение", web_app: { url: options.url } }],
      ],
    };
  }

  const result = await tgApi(token, "sendMessage", body);
  return result.ok;
}
