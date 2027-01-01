import { resolveAppUrl } from "./bot-config";
import { listMyGames } from "./games";
import { rankOf } from "./ranks";
import { sendTelegramMessage, type TelegramUpdate } from "./telegram";
import { findUserByTelegramId } from "./users";

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export const BOT_COMMANDS = [
  { command: "start", description: "Открыть шахматы" },
  { command: "stats", description: "Рейтинг, ранг и монеты" },
  { command: "games", description: "Последние партии" },
  { command: "help", description: "Справка" },
];

/**
 * Обработка входящего обновления Telegram.
 * Используется и вебхуком, и long polling — логика одна.
 */
export async function handleBotUpdate(update: TelegramUpdate, options?: { token?: string }): Promise<void> {
  const message = update.message;
  const chatId = message?.chat?.id;
  const fromId = message?.from?.id;
  const text = message?.text?.trim() ?? "";
  if (!chatId || !fromId || !text) return;

  const token = options?.token;
  const appUrl = await resolveAppUrl();
  const firstName = message?.from?.first_name ?? "друг";
  const send = (body: string) =>
    sendTelegramMessage(
      chatId,
      body,
      appUrl ? { url: appUrl, buttonText: "Открыть шахматы", token } : { token },
    );

  if (text.startsWith("/start")) {
    await send(
      `Привет, ${escapeHtml(firstName)}! 👋\n\nЭто <b>шахматы в Telegram</b>: рейтинговые партии с подбором по ELO, приглашения друзей по ссылке, 24 ранга, монеты за победы и магазин скинов.\n\nКоманды: /stats — профиль, /games — последние партии, /help — помощь.`,
    );
    return;
  }

  if (text.startsWith("/stats")) {
    const user = await findUserByTelegramId(fromId);
    if (!user) {
      await send(
        "Пока не вижу ваш профиль. Откройте приложение кнопкой ниже — после первого входа статистика появится здесь.",
      );
      return;
    }

    const rank = rankOf(user.elo);
    await send(
      `🏅 <b>${rank.label}</b> · ${rank.tierTitle}\nELO: <b>${user.elo}</b>${
        rank.nextLevel && rank.eloToNext !== null ? ` (до уровня ${rank.nextLevel}: ${rank.eloToNext})` : ""
      }\nМонеты: <b>${user.coins}</b>\nПартии: ${user.wins} побед / ${user.losses} поражений / ${user.draws} ничьих\nРейтинговых игр: ${user.ratedGames}`,
    );
    return;
  }

  if (text.startsWith("/games")) {
    const user = await findUserByTelegramId(fromId);
    if (!user) {
      await send("Откройте приложение — после первого входа покажу историю партий.");
      return;
    }

    const recent = (await listMyGames(user.id, 5)).filter((game) => game.status === "finished");
    if (recent.length === 0) {
      await send("Завершённых партий пока нет. Сыграйте первую!");
      return;
    }

    const lines = recent
      .map((game) => {
        const label = game.outcome === "win" ? "победа" : game.outcome === "loss" ? "поражение" : "ничья";
        const coins = game.coinDelta ? `, ${game.coinDelta > 0 ? "+" : ""}${game.coinDelta} 🪙` : "";
        const elo = game.eloDelta ? `, ELO ${game.eloDelta > 0 ? "+" : ""}${game.eloDelta}` : "";
        return `• ${escapeHtml(game.opponentName)} — ${label}${elo}${coins}`;
      })
      .join("\n");

    await send(`<b>Последние партии</b>\n\n${lines}`);
    return;
  }

  await send(
    "Я умею: /start — открыть шахматы, /stats — рейтинг и монеты, /games — последние партии, /help — справка.",
  );
}
