import { handleBotUpdate } from "./bot";
import { resolveBotToken } from "./bot-config";
import { tgApi, type TelegramUpdate } from "./telegram";

/**
 * Long polling — запасной режим для бота, когда нельзя поставить вебхук.
 * Цикл живёт в памяти серверного процесса (Next.js route handlers),
 * поэтому состояние храним в globalThis, чтобы не плодить копии.
 */
type PollerState = {
  running: boolean;
  offset: number;
  updatesHandled: number;
  lastError: string | null;
  startedAt: number | null;
  timer: ReturnType<typeof setTimeout> | null;
  username: string | null;
};

const globalForPoller = globalThis as typeof globalThis & {
  __tgBotPoller?: PollerState;
};

function state(): PollerState {
  if (!globalForPoller.__tgBotPoller) {
    globalForPoller.__tgBotPoller = {
      running: false,
      offset: 0,
      updatesHandled: 0,
      lastError: null,
      startedAt: null,
      timer: null,
      username: null,
    };
  }
  return globalForPoller.__tgBotPoller;
}

const POLL_INTERVAL_MS = 2000;

async function tick(): Promise<void> {
  const s = state();
  if (!s.running) return;

  const { token } = await resolveBotToken();
  if (!token) {
    s.running = false;
    s.lastError = "Токен бота не найден";
    return;
  }

  try {
    const response = await tgApi<TelegramUpdate[]>(
      token,
      "getUpdates",
      { offset: s.offset, timeout: 0, allowed_updates: ["message"] },
      { timeoutMs: 6000 },
    );

    if (!response.ok) {
      s.lastError =
        response.error_code === 409
          ? "Вебхук всё ещё активен — polling невозможен. Отключите вебхук или используйте режим вебхука."
          : (response.description ?? "ошибка getUpdates");

      // 409 и прочие постоянные ошибки: прекращаем цикл, чтобы не спамить Telegram
      if (response.error_code === 409) {
        s.running = false;
        return;
      }
    } else {
      s.lastError = null;
      const updates = response.result ?? [];
      for (const update of updates) {
        if (typeof update.update_id === "number") {
          s.offset = Math.max(s.offset, update.update_id + 1);
        }
        try {
          await handleBotUpdate(update, { token });
          s.updatesHandled += 1;
        } catch {
          // одно сломанное обновление не должно останавливать цикл
        }
      }
    }
  } catch (error) {
    s.lastError = error instanceof Error ? error.message : "network_error";
  }

  if (s.running) {
    s.timer = setTimeout(() => void tick(), POLL_INTERVAL_MS);
  }
}

export function startPolling(): { started: boolean; error?: string } {
  const s = state();
  if (s.running) return { started: true };

  s.running = true;
  s.startedAt = Date.now();
  s.lastError = null;
  s.offset = 0;
  s.timer = setTimeout(() => void tick(), 0);
  return { started: true };
}

export function stopPolling(): void {
  const s = state();
  s.running = false;
  if (s.timer) {
    clearTimeout(s.timer);
    s.timer = null;
  }
}

export function pollingStatus(): {
  running: boolean;
  updatesHandled: number;
  lastError: string | null;
  startedAt: number | null;
} {
  const s = state();
  return {
    running: s.running,
    updatesHandled: s.updatesHandled,
    lastError: s.lastError,
    startedAt: s.startedAt,
  };
}
