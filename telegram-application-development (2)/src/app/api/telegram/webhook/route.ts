import { handleBotUpdate } from "@/lib/bot";
import { resolveBotToken, resolveWebhookSecret } from "@/lib/bot-config";
import type { TelegramUpdate } from "@/lib/telegram";

export const dynamic = "force-dynamic";

export async function GET() {
  const { token } = await resolveBotToken();
  return Response.json({
    ok: true,
    configured: Boolean(token),
    hint: "Сюда Telegram присылает обновления. Настроить бота можно в приложении: кнопка «Бот» в шапке.",
  });
}

export async function POST(request: Request) {
  const { token } = await resolveBotToken();
  if (!token) {
    // Без токена подтверждаем получение, чтобы Telegram не ретраил запрос.
    return Response.json({ ok: true, skipped: "bot_token_missing" });
  }

  const secret = await resolveWebhookSecret();
  if (secret) {
    const provided = request.headers.get("x-telegram-bot-api-secret-token");
    if (provided !== secret) {
      return Response.json({ ok: false, error: "forbidden" }, { status: 401 });
    }
  }

  let update: TelegramUpdate;
  try {
    update = (await request.json()) as TelegramUpdate;
  } catch {
    return Response.json({ ok: true });
  }

  try {
    await handleBotUpdate(update, { token });
  } catch {
    // Ошибку обработки не пробрасываем: Telegram иначе будет ретраить одно и то же.
  }

  return Response.json({ ok: true });
}
