"use client";

import { useCallback, useEffect, useState } from "react";
import { BotIcon, LinkIcon } from "@/components/icons";

type BotStatus = {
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

type PollingInfo = {
  running: boolean;
  updatesHandled: number;
  lastError: string | null;
};

type SetupResponse = {
  ok?: boolean;
  problem?: string;
  message?: string;
  status?: BotStatus;
  polling?: PollingInfo;
};

type Props = {
  origin: string;
  onBack: () => void;
  haptic?: (kind: "tap" | "select" | "success" | "error") => void;
};

export default function BotView({ origin, onBack, haptic }: Props) {
  const [status, setStatus] = useState<BotStatus | null>(null);
  const [polling, setPolling] = useState<PollingInfo | null>(null);
  const [token, setToken] = useState("");
  const [appUrl, setAppUrl] = useState(origin);
  const [mode, setMode] = useState<"webhook" | "polling">("webhook");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (origin) setAppUrl((prev) => (prev === origin ? prev : prev || origin));
  }, [origin]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/telegram/setup");
      const data = (await response.json()) as SetupResponse;
      if (data.status) {
        setStatus(data.status);
        setPolling(data.polling ?? null);
        setMode(data.status.mode);
      }
    } catch {
      setError("Не удалось получить статус бота.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Пока идёт long polling, обновляем счётчики
  useEffect(() => {
    if (!polling?.running) return;
    const timer = setInterval(async () => {
      try {
        const response = await fetch("/api/telegram/polling");
        const data = (await response.json()) as { polling?: PollingInfo };
        if (data.polling) setPolling(data.polling);
      } catch {
        // игнорируем разовый сбой
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [polling?.running]);

  async function connect() {
    const value = token.trim();
    if (busy) return;
    if (value.length === 0) {
      setError("Вставьте токен бота от @BotFather.");
      return;
    }

    setBusy(true);
    setError(null);
    setSuccess(null);

    try {
      const response = await fetch("/api/telegram/setup", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ token: value, appUrl: appUrl.trim() || origin, mode }),
      });
      const data = (await response.json()) as SetupResponse;

      if (data.status) {
        setStatus(data.status);
        setPolling(data.polling ?? null);
      }

      if (response.ok && data.ok) {
        setToken("");
        setSuccess(
          mode === "polling"
            ? "Бот подключён: команды работают через long polling."
            : "Бот подключён: вебхук и кнопка меню настроены.",
        );
        haptic?.("success");
      } else {
        setError(data.message ?? data.problem ?? "Не удалось подключить бота.");
        haptic?.("error");
      }
    } catch {
      setError("Нет связи с сервером.");
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    if (busy) return;
    setBusy(true);
    setError(null);
    setSuccess(null);
    try {
      const response = await fetch("/api/telegram/setup", { method: "DELETE" });
      const data = (await response.json()) as SetupResponse;
      if (data.status) setStatus(data.status);
      setPolling(null);
      if (response.ok) {
        setSuccess("Бот отключён, токен удалён с сервера.");
      } else {
        setError(data.message ?? "Не удалось отключить бота.");
      }
    } catch {
      setError("Нет связи с сервером.");
    } finally {
      setBusy(false);
    }
  }

  const configured = Boolean(status?.configured);

  return (
    <div className="relative flex h-full min-h-0 flex-col">
      <header
        className="flex shrink-0 items-center gap-2 px-3 py-2.5"
        style={{ borderBottom: "1px solid var(--tg-border)" }}
      >
        <button
          type="button"
          onClick={onBack}
          aria-label="Назад"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[17px] transition active:scale-90"
          style={{ background: "var(--tg-card)" }}
        >
          ←
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14.5px] font-semibold leading-tight">Бот в Telegram</p>
          <p className="truncate text-[11.5px]" style={{ color: "var(--tg-hint)" }}>
            {configured ? "Подключён" : "Не подключён"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="shrink-0 rounded-full px-3 py-1.5 text-[12px] font-medium transition active:scale-95 disabled:opacity-50"
          style={{ background: "var(--tg-card)", color: "var(--tg-text)" }}
        >
          {loading ? "…" : "Обновить"}
        </button>
      </header>

      <div className="tg-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-5 pt-4">
        {error && (
          <div
            className="mb-3 rounded-xl px-3 py-2.5 text-[12.5px] font-medium text-white"
            style={{ background: "var(--tg-danger)" }}
          >
            {error}
          </div>
        )}
        {success && (
          <div
            className="mb-3 rounded-xl px-3 py-2.5 text-[12.5px] font-medium"
            style={{
              background: "color-mix(in srgb, var(--tg-success) 20%, transparent)",
              color: "var(--tg-success)",
            }}
          >
            {success}
          </div>
        )}

        {status?.problem && !configured && (
          <div
            className="mb-3 rounded-xl px-3 py-2.5 text-[12.5px] leading-relaxed"
            style={{
              background: "color-mix(in srgb, var(--tg-danger) 14%, transparent)",
              color: "var(--tg-danger)",
            }}
          >
            {status.problem}
          </div>
        )}

        {configured && status && (
          <>
            <section
              className="rounded-2xl p-4"
              style={{
                background:
                  "linear-gradient(135deg, color-mix(in srgb, var(--tg-accent) 20%, var(--tg-card)) 0%, var(--tg-card) 70%)",
              }}
            >
              <div className="flex items-center gap-3">
                <span
                  className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl"
                  style={{ background: "color-mix(in srgb, var(--tg-text) 10%, transparent)" }}
                >
                  <BotIcon className="h-6 w-6" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[16px] font-semibold leading-tight">
                    {status.botName ?? "Ваш бот"}
                  </p>
                  <p className="truncate text-[12.5px]" style={{ color: "var(--tg-hint)" }}>
                    {status.botUsername ? `@${status.botUsername}` : "username недоступен"}
                  </p>
                </div>
                <span
                  className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold"
                  style={{
                    background: "color-mix(in srgb, var(--tg-success) 18%, transparent)",
                    color: "var(--tg-success)",
                  }}
                >
                  активен
                </span>
              </div>

              {status.botLink && (
                <a
                  href={status.botLink}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-[14px] font-semibold transition active:scale-[0.98]"
                  style={{ background: "var(--tg-accent)", color: "var(--tg-on-accent)" }}
                >
                  <LinkIcon className="h-4 w-4" />
                  Открыть бота в Telegram
                </a>
              )}
              <p className="mt-2 text-center text-[11.5px]" style={{ color: "var(--tg-hint)" }}>
                Нажмите «Начать» в чате или кнопку меню «Играть в шахматы»
              </p>
            </section>

            <section className="mt-3 rounded-2xl p-4" style={{ background: "var(--tg-card)" }}>
              <p className="text-[13px] font-semibold">Параметры подключения</p>
              <dl className="mt-3 space-y-2 text-[12.5px]">
                <Row label="Токен" value={status.tokenMasked ?? "—"} />
                <Row
                  label="Источник токена"
                  value={
                    status.source === "env"
                      ? "переменная окружения"
                      : status.source === "db"
                        ? "настройки приложения"
                        : "—"
                  }
                />
                <Row label="Адрес приложения" value={status.appUrl ?? "—"} />
                <Row
                  label="Режим"
                  value={status.mode === "polling" ? "long polling" : "вебхук"}
                />
                <Row
                  label="Вебхук"
                  value={
                    status.webhookUrl
                      ? `${status.webhookOk ? "работает" : "с ошибкой"} · ${status.webhookUrl}`
                      : "не установлен"
                  }
                />
                <Row
                  label="Кнопка меню"
                  value={
                    status.menuButton?.type === "web_app"
                      ? `«${status.menuButton.text ?? "Меню"}»`
                      : "не настроена"
                  }
                />
                <Row
                  label="Команды бота"
                  value={status.commandsCount ? `${status.commandsCount} шт.` : "не заданы"}
                />
              </dl>

              {status.webhookError && (
                <p
                  className="mt-3 rounded-lg px-3 py-2 text-[12px]"
                  style={{
                    background: "color-mix(in srgb, var(--tg-danger) 14%, transparent)",
                    color: "var(--tg-danger)",
                  }}
                >
                  Ошибка доставки: {status.webhookError}
                </p>
              )}

              {polling?.running && (
                <p className="mt-3 text-[12px]" style={{ color: "var(--tg-hint)" }}>
                  Long polling активен · обработано обновлений: {polling.updatesHandled}
                  {polling.lastError ? ` · ${polling.lastError}` : ""}
                </p>
              )}

              {status.source === "db" && (
                <button
                  type="button"
                  onClick={() => void disconnect()}
                  disabled={busy}
                  className="mt-3.5 w-full rounded-xl px-3 py-2.5 text-[13px] font-medium transition active:scale-95 disabled:opacity-50"
                  style={{ background: "var(--tg-card-hover)", color: "var(--tg-hint)" }}
                >
                  Отключить бота и удалить токен
                </button>
              )}

              {status.source === "env" && (
                <p className="mt-3 text-[11.5px] leading-relaxed" style={{ color: "var(--tg-hint)" }}>
                  Токен задан переменной окружения TELEGRAM_BOT_TOKEN — чтобы отключить бота,
                  уберите её из настроек окружения.
                </p>
              )}
            </section>
          </>
        )}

        {!configured && (
          <section className="rounded-2xl p-4" style={{ background: "var(--tg-card)" }}>
            <p className="text-[15px] font-semibold">Подключить бота</p>
            <p className="mt-1 text-[12.5px] leading-relaxed" style={{ color: "var(--tg-hint)" }}>
              Вставьте токен от @BotFather — приложение само проверит его, поставит вебхук и добавит
              кнопку меню. Перезапуск и правка .env не нужны.
            </p>

            <label className="mt-3.5 block text-[11.5px] font-semibold uppercase tracking-[0.12em]" style={{ color: "var(--tg-hint)" }}>
              Токен бота
            </label>
            <input
              value={token}
              onChange={(event) => setToken(event.target.value)}
              placeholder="1234567890:AAH..."
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              className="mt-1.5 w-full rounded-xl px-3.5 py-2.5 text-[13.5px] outline-none placeholder:opacity-45"
              style={{ background: "var(--tg-card-hover)", color: "var(--tg-text)" }}
            />

            <label className="mt-3 block text-[11.5px] font-semibold uppercase tracking-[0.12em]" style={{ color: "var(--tg-hint)" }}>
              Адрес приложения (HTTPS)
            </label>
            <input
              value={appUrl}
              onChange={(event) => setAppUrl(event.target.value)}
              placeholder="https://ваш-домен"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              className="mt-1.5 w-full rounded-xl px-3.5 py-2.5 text-[13.5px] outline-none placeholder:opacity-45"
              style={{ background: "var(--tg-card-hover)", color: "var(--tg-text)" }}
            />

            <div className="mt-3 flex gap-1 rounded-full p-1" style={{ background: "var(--tg-card-hover)" }}>
              <ModeTab
                active={mode === "webhook"}
                onClick={() => setMode("webhook")}
                label="Вебхук"
              />
              <ModeTab
                active={mode === "polling"}
                onClick={() => setMode("polling")}
                label="Long polling"
              />
            </div>
            <p className="mt-2 text-[11.5px] leading-relaxed" style={{ color: "var(--tg-hint)" }}>
              {mode === "webhook"
                ? "Вебхук: Telegram сам присылает команды на /api/telegram/webhook. Нужен публичный HTTPS-адрес."
                : "Long polling: сервер сам опрашивает Telegram. Подходит, если вебхук поставить нельзя."}
            </p>

            <button
              type="button"
              onClick={() => void connect()}
              disabled={busy || token.trim().length === 0}
              className="mt-3.5 w-full rounded-xl px-4 py-3 text-[14px] font-semibold transition active:scale-[0.98] disabled:opacity-45"
              style={{ background: "var(--tg-accent)", color: "var(--tg-on-accent)" }}
            >
              {busy ? "Проверяем токен…" : "Подключить бота"}
            </button>
          </section>
        )}

        <section className="mt-3 rounded-2xl p-4" style={{ background: "var(--tg-card)" }}>
          <p className="text-[13px] font-semibold">Как получить токен</p>
          <ol className="mt-2.5 space-y-2 text-[12.5px] leading-relaxed" style={{ color: "var(--tg-hint)" }}>
            <li>1. Откройте @BotFather в Telegram.</li>
            <li>2. Отправьте /newbot, придумайте имя и username (латиницей, с окончанием bot).</li>
            <li>3. BotFather пришлёт токен вида 1234567890:AAH… — скопируйте его.</li>
            <li>4. Вставьте токен в поле выше и нажмите «Подключить бота».</li>
          </ol>
          <p className="mt-3 text-[11.5px] leading-relaxed" style={{ color: "var(--tg-hint)" }}>
            Токен хранится на сервере и никогда не отдаётся в браузер. С ним сервер проверяет подпись
            initData, когда приложение открыто внутри Telegram.
          </p>
        </section>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="shrink-0" style={{ color: "var(--tg-hint)" }}>
        {label}
      </dt>
      <dd className="min-w-0 break-words text-right font-medium">{value}</dd>
    </div>
  );
}

function ModeTab({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex-1 rounded-full px-3 py-2 text-[12.5px] font-medium transition"
      style={
        active
          ? { background: "var(--tg-accent)", color: "var(--tg-on-accent)" }
          : { color: "var(--tg-hint)" }
      }
    >
      {label}
    </button>
  );
}
