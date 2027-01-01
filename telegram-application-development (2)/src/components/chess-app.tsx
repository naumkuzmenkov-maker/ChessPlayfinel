"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import BotView from "@/components/bot-view";
import GameView from "@/components/game-view";
import InfoPanel from "@/components/info-panel";
import LobbyView, { GamesList } from "@/components/lobby-view";
import RankBadge from "@/components/rank-badge";
import RankUpOverlay from "@/components/rank-up-overlay";
import ShopView from "@/components/shop-view";
import { BotIcon, ChessIcon, HistoryIcon, MoonIcon, ShopIcon, SunIcon } from "@/components/icons";
import { rankLevel } from "@/lib/ranks";
import { useTelegramWebApp, type TelegramThemeParams } from "@/lib/use-telegram";
import type {
  AuthMode,
  AuthResponse,
  GameDTO,
  GameSummaryDTO,
  MatchmakingState,
  MeResponse,
  ProfileDTO,
} from "@/lib/types";

type Tab = "play" | "history" | "shop";

type Props = {
  initialProfile: ProfileDTO | null;
  initialOwnedSkins: string[];
  initialGames: GameSummaryDTO[];
  initialMode: AuthMode | null;
  initialJoinCode: string | null;
};

export default function ChessApp({
  initialProfile,
  initialOwnedSkins,
  initialGames,
  initialMode,
  initialJoinCode,
}: Props) {
  const router = useRouter();
  const { webApp, checked, isTelegram } = useTelegramWebApp();

  const [profile, setProfile] = useState<ProfileDTO | null>(initialProfile);
  const [ownedSkins, setOwnedSkins] = useState<string[]>(initialOwnedSkins);
  const [mode, setMode] = useState<AuthMode | null>(initialMode);
  const [games, setGames] = useState<GameSummaryDTO[]>(initialGames);
  const [tab, setTab] = useState<Tab>("play");
  const [view, setView] = useState<"app" | "bot">("app");
  const [game, setGame] = useState<GameDTO | null>(null);
  const [queue, setQueue] = useState<MatchmakingState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [scheme, setScheme] = useState<"light" | "dark">("dark");
  const [origin, setOrigin] = useState("");
  const [rankUp, setRankUp] = useState<{
    fromLevel: number;
    toLevel: number;
    elo: number;
    prevElo: number;
  } | null>(null);

  const bootRef = useRef(false);
  const joinRef = useRef(false);
  const busyRef = useRef(false);
  const versionRef = useRef<{ id: number; version: number } | null>(null);
  const finishedSeen = useRef<Set<number>>(new Set());

  /* ----------------------------- авторизация ----------------------------- */

  const refreshMe = useCallback(async (): Promise<ProfileDTO | null> => {
    try {
      const response = await fetch("/api/me");
      if (!response.ok) return null;
      const data = (await response.json()) as MeResponse;
      if (!data.ok) return null;
      setProfile(data.profile);
      setOwnedSkins(data.ownedSkins);
      setGames(data.games);
      return data.profile;
    } catch {
      // тихо игнорируем: следующий опрос повторит
      return null;
    }
  }, []);

  const applyAuth = useCallback(
    (data: AuthResponse) => {
      setProfile(data.profile);
      setOwnedSkins(data.ownedSkins);
      setMode(data.mode);
      void refreshMe();
    },
    [refreshMe],
  );

  useEffect(() => {
    if (!checked || bootRef.current) return;
    bootRef.current = true;

    const initData = webApp?.initData ?? "";

    void (async () => {
      if (initData) {
        try {
          const response = await fetch("/api/auth", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ initData }),
          });
          if (response.ok) {
            applyAuth((await response.json()) as AuthResponse);
            return;
          }
          const payload = (await response.json().catch(() => null)) as { error?: string } | null;
          setNotice(
            payload?.error === "bot_token_missing"
              ? "Приложение открыто из Telegram, но на сервере не задан TELEGRAM_BOT_TOKEN — подпись initData проверить нельзя. Работаем в демо-режиме."
              : "Не удалось проверить подпись initData. Работаем в демо-режиме.",
          );
        } catch {
          setNotice("Сервер не ответил на проверку initData. Работаем в демо-режиме.");
        }
      }

      try {
        const response = await fetch("/api/auth", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: "{}",
        });
        if (response.ok) applyAuth((await response.json()) as AuthResponse);
      } catch {
        setError("Нет связи с сервером. Обновите страницу.");
      }
    })();
  }, [checked, webApp, applyAuth]);

  /* -------------------------------- тема --------------------------------- */

  useEffect(() => {
    if (!webApp) return;
    const root = document.documentElement;
    const params: TelegramThemeParams = webApp.themeParams ?? {};

    const map: Record<string, string | undefined> = {
      "--tg-bg": params.bg_color,
      "--tg-card": params.secondary_bg_color ?? params.section_bg_color,
      "--tg-text": params.text_color,
      "--tg-hint": params.subtitle_text_color ?? params.hint_color,
      "--tg-accent": params.button_color ?? params.link_color,
      "--tg-on-accent": params.button_text_color,
      "--tg-border": params.section_separator_color,
      "--tg-danger": params.destructive_text_color,
    };

    const applied: string[] = [];
    for (const [key, value] of Object.entries(map)) {
      if (typeof value === "string" && value.length > 0) {
        root.style.setProperty(key, value);
        applied.push(key);
      }
    }

    setScheme(webApp.colorScheme === "light" ? "light" : "dark");

    try {
      if (params.bg_color) {
        webApp.setHeaderColor?.(params.bg_color);
        webApp.setBackgroundColor?.(params.bg_color);
      }
    } catch {
      // часть клиентов не поддерживает эти методы
    }

    return () => {
      for (const key of applied) root.style.removeProperty(key);
    };
  }, [webApp]);

  useEffect(() => {
    document.documentElement.dataset.theme = scheme;
  }, [scheme]);

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const haptic = useCallback(
    (kind: "tap" | "select" | "success" | "error") => {
      try {
        const feedback = webApp?.HapticFeedback;
        if (!feedback) return;
        if (kind === "success") feedback.notificationOccurred?.("success");
        else if (kind === "error") feedback.notificationOccurred?.("error");
        else if (kind === "select") feedback.selectionChanged?.();
        else feedback.impactOccurred?.("light");
      } catch {
        // ignore
      }
    },
    [webApp],
  );

  /* ------------------------------ партии --------------------------------- */

  const updateGame = useCallback(
    (next: GameDTO) => {
      const current = versionRef.current;
      if (current && current.id === next.id && next.version < current.version) return;
      versionRef.current = { id: next.id, version: next.version };
      setGame(next);

      if (next.status === "finished" && !finishedSeen.current.has(next.id)) {
        finishedSeen.current.add(next.id);
        haptic(next.result && next.myColor && next.result !== "draw" ? "success" : "tap");

        // После партии обновляем профиль и проверяем, не вырос ли уровень ранга.
        void (async () => {
          const fresh = await refreshMe();
          if (!fresh || next.eloDelta === null || next.eloDelta <= 0) return;

          const prevElo = fresh.elo - next.eloDelta;
          const fromLevel = rankLevel(prevElo);
          const toLevel = rankLevel(fresh.elo);

          if (toLevel > fromLevel) {
            setRankUp({ fromLevel, toLevel, elo: fresh.elo, prevElo });
            haptic("success");
          }
        })();
      }
    },
    [refreshMe, haptic],
  );

  const openGame = useCallback((next: GameDTO) => {
    versionRef.current = { id: next.id, version: next.version };
    setGame(next);
    setTab("play");
    setQueue(null);
    setError(null);
  }, []);

  const openGameById = useCallback(async (gameId: number) => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/games/${gameId}`);
      const data = (await response.json()) as { ok?: boolean; game?: GameDTO; message?: string };
      if (response.ok && data.ok && data.game) openGame(data.game);
      else setError(data.message ?? "Не удалось открыть партию.");
    } catch {
      setError("Нет связи с сервером.");
    } finally {
      setBusy(false);
    }
  }, [openGame]);

  const joinByCode = useCallback(
    async (code: string) => {
      setBusy(true);
      setError(null);
      try {
        const response = await fetch("/api/games/join", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ code }),
        });
        const data = (await response.json()) as { ok?: boolean; game?: GameDTO; message?: string };
        if (response.ok && data.ok && data.game) {
          openGame(data.game);
          haptic("success");
        } else {
          setError(data.message ?? "Не удалось войти в партию.");
        }
      } catch {
        setError("Нет связи с сервером.");
      } finally {
        setBusy(false);
      }
    },
    [openGame, haptic],
  );

  // Переход по ссылке-приглашению /play/CODE
  useEffect(() => {
    if (!profile || !initialJoinCode || joinRef.current) return;
    joinRef.current = true;
    void joinByCode(initialJoinCode).finally(() => router.replace("/"));
  }, [profile, initialJoinCode, joinByCode, router]);

  const createFriendly = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/games", { method: "POST" });
      const data = (await response.json()) as { ok?: boolean; game?: GameDTO };
      if (response.ok && data.ok && data.game) {
        openGame(data.game);
        haptic("tap");
      } else {
        setError("Не удалось создать партию.");
      }
    } catch {
      setError("Нет связи с сервером.");
    } finally {
      setBusy(false);
    }
  }, [openGame, haptic]);

  const startRanked = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const response = await fetch("/api/matchmaking", { method: "POST" });
      const data = (await response.json()) as { ok?: boolean; state?: MatchmakingState };
      if (!response.ok || !data.ok || !data.state) {
        setError("Не удалось начать поиск соперника.");
        return;
      }
      if (data.state.status === "matched" && data.state.game) {
        openGame(data.state.game);
        haptic("success");
      } else {
        setQueue(data.state);
      }
    } catch {
      setError("Нет связи с сервером.");
    } finally {
      setBusy(false);
    }
  }, [openGame, haptic]);

  const cancelQueue = useCallback(async () => {
    setQueue(null);
    try {
      await fetch("/api/matchmaking", { method: "DELETE" });
    } catch {
      // очередь всё равно очистится на сервере по таймауту
    }
  }, []);

  const makeMove = useCallback(
    async (from: string, to: string, promotion?: string) => {
      if (!game) return;
      const gameId = game.id;
      busyRef.current = true;
      setBusy(true);
      setError(null);
      try {
        const response = await fetch(`/api/games/${gameId}/move`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ from, to, promotion }),
        });
        const data = (await response.json()) as { ok?: boolean; game?: GameDTO; error?: string };
        if (response.ok && data.ok && data.game) {
          updateGame(data.game);
          haptic("tap");
        } else if (response.status === 409) {
          // позиция уже изменилась — подтянем актуальную
          const fresh = await fetch(`/api/games/${gameId}`);
          const freshData = (await fresh.json()) as { ok?: boolean; game?: GameDTO };
          if (fresh.ok && freshData.game) updateGame(freshData.game);
        } else if (data.error !== "illegal_move") {
          setError("Ход не принят сервером.");
        }
      } catch {
        setError("Ход не отправился. Проверьте соединение.");
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [game, updateGame, haptic],
  );

  const resign = useCallback(async () => {
    if (!game) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/games/${game.id}/resign`, { method: "POST" });
      const data = (await response.json()) as { ok?: boolean; game?: GameDTO };
      if (response.ok && data.ok && data.game) updateGame(data.game);
      else setError("Не удалось завершить партию.");
    } catch {
      setError("Нет связи с сервером.");
    } finally {
      setBusy(false);
    }
  }, [game, updateGame]);

  const cancelWaiting = useCallback(async () => {
    if (!game) return;
    setBusy(true);
    setError(null);
    try {
      const response = await fetch(`/api/games/${game.id}`, { method: "DELETE" });
      if (response.ok) {
        setGame(null);
        await refreshMe();
      } else {
        setError("Партия уже началась — отменить нельзя.");
      }
    } catch {
      setError("Нет связи с сервером.");
    } finally {
      setBusy(false);
    }
  }, [game, refreshMe]);

  const backToLobby = useCallback(() => {
    setGame(null);
    versionRef.current = null;
    void refreshMe();
  }, [refreshMe]);

  const rematch = useCallback(() => {
    const previousMode = game?.mode ?? "friendly";
    setGame(null);
    if (previousMode === "ranked") void startRanked();
    else void createFriendly();
  }, [game, startRanked, createFriendly]);

  const shareInvite = useCallback(async () => {
    if (!game || !origin) return;
    const link = `${origin}/play/${game.code}`;
    const shareUrl = `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(
      "Сыграем партию в шахматы?",
    )}`;

    if (webApp?.openTelegramLink) {
      try {
        webApp.openTelegramLink(shareUrl);
        return;
      } catch {
        // упадём в копирование ссылки
      }
    }

    try {
      await navigator.clipboard.writeText(link);
      setNotice("Ссылка-приглашение скопирована — отправьте её другу.");
    } catch {
      setError("Не удалось скопировать ссылку. Скопируйте её вручную из карточки партии.");
    }
  }, [game, origin, webApp]);

  /* ------------------------------- опросы -------------------------------- */

  const activeGameId = game?.id ?? null;
  const activeGameStatus = game?.status ?? null;

  useEffect(() => {
    if (!activeGameId || activeGameStatus === "finished") return;

    const tick = async () => {
      if (busyRef.current) return;
      try {
        const response = await fetch(`/api/games/${activeGameId}`);
        if (!response.ok) return;
        const data = (await response.json()) as { ok?: boolean; game?: GameDTO };
        if (data.ok && data.game) updateGame(data.game);
      } catch {
        // следующий тик повторит
      }
    };

    const timer = setInterval(tick, 1500);
    return () => clearInterval(timer);
  }, [activeGameId, activeGameStatus, updateGame]);

  const searching = queue?.status === "searching";

  useEffect(() => {
    if (!searching) return;

    const tick = async () => {
      try {
        const response = await fetch("/api/matchmaking");
        if (!response.ok) return;
        const data = (await response.json()) as { ok?: boolean; state?: MatchmakingState };
        if (!data.ok || !data.state) return;

        if (data.state.status === "matched" && data.state.game) {
          setQueue(null);
          openGame(data.state.game);
          haptic("success");
        } else if (data.state.status === "idle") {
          setQueue(null);
        } else {
          setQueue(data.state);
        }
      } catch {
        // следующий тик повторит
      }
    };

    const timer = setInterval(tick, 2000);
    return () => clearInterval(timer);
  }, [searching, openGame, haptic]);

  const closeRankUp = useCallback(() => setRankUp(null), []);

  /* ------------------------------- магазин -------------------------------- */

  const buySkin = useCallback(
    async (skinId: string) => {
      setBusy(true);
      setError(null);
      try {
        const response = await fetch("/api/shop/buy", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ skinId }),
        });
        const data = (await response.json()) as {
          ok?: boolean;
          profile?: ProfileDTO;
          ownedSkins?: string[];
          message?: string;
        };
        if (response.ok && data.ok && data.profile) {
          setProfile(data.profile);
          if (data.ownedSkins) setOwnedSkins(data.ownedSkins);
          haptic("success");
        } else {
          setError(data.message ?? "Не удалось купить скин.");
          haptic("error");
        }
      } catch {
        setError("Нет связи с сервером.");
      } finally {
        setBusy(false);
      }
    },
    [haptic],
  );

  const equipSkin = useCallback(
    async (skinId: string) => {
      setBusy(true);
      setError(null);
      try {
        const response = await fetch("/api/skins/equip", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ skinId }),
        });
        const data = (await response.json()) as {
          ok?: boolean;
          profile?: ProfileDTO;
          message?: string;
        };
        if (response.ok && data.ok && data.profile) {
          setProfile(data.profile);
          haptic("tap");
        } else {
          setError(data.message ?? "Не удалось надеть скин.");
        }
      } catch {
        setError("Нет связи с сервером.");
      } finally {
        setBusy(false);
      }
    },
    [haptic],
  );

  /* -------------------------------- разметка ------------------------------ */

  const inviteLink = game && origin ? `${origin}/play/${game.code}` : "";

  const header = (
    <header
      className="flex shrink-0 items-center gap-3 px-4 py-3"
      style={{ borderBottom: "1px solid var(--tg-border)" }}
    >
      <Avatar profile={profile} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold leading-tight">
          {profile ? `Привет, ${profile.firstName}!` : "Подключаемся…"}
        </p>
        <p className="truncate text-[11.5px]" style={{ color: "var(--tg-hint)" }}>
          {mode === "telegram" ? "Telegram · initData проверен" : "Демо-режим · прогресс в базе"}
        </p>
      </div>

      {profile && (
        <>
          <span
            className="shrink-0 rounded-full px-2.5 py-1 text-[12px] font-semibold"
            style={{
              background: "color-mix(in srgb, #ffc93c 18%, transparent)",
              color: "#ffc93c",
            }}
            title="Монеты"
          >
            {profile.coins} 🪙
          </span>
          <span
            className="flex shrink-0 items-center gap-1.5 rounded-full py-0.5 pl-0.5 pr-2.5"
            style={{
              background: "color-mix(in srgb, var(--tg-accent) 14%, transparent)",
              color: "var(--tg-accent)",
            }}
            title="Рейтинг ELO и уровень"
          >
            <RankBadge level={rankLevel(profile.elo)} size="sm" />
            <span className="text-[12px] font-semibold">{profile.elo}</span>
          </span>
        </>
      )}

      <button
        type="button"
        onClick={() => {
          setView(view === "bot" ? "app" : "bot");
          haptic("tap");
        }}
        aria-label="Настройка бота в Telegram"
        title="Бот в Telegram"
        className="grid h-9 w-9 shrink-0 place-items-center rounded-full transition active:scale-95"
        style={
          view === "bot"
            ? { background: "var(--tg-accent)", color: "var(--tg-on-accent)" }
            : { background: "var(--tg-card)", color: "var(--tg-text)" }
        }
      >
        <BotIcon className="h-[18px] w-[18px]" />
      </button>

      {!isTelegram && (
        <button
          type="button"
          onClick={() => setScheme((prev) => (prev === "dark" ? "light" : "dark"))}
          aria-label="Переключить тему"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full transition active:scale-95"
          style={{ background: "var(--tg-card)", color: "var(--tg-text)" }}
        >
          {scheme === "dark" ? <SunIcon /> : <MoonIcon />}
        </button>
      )}
    </header>
  );

  const content = view === "bot" ? (
    <BotView origin={origin} onBack={() => setView("app")} haptic={haptic} />
  ) : !profile ? (
    <div className="flex h-full flex-col items-center justify-center gap-3 py-16 text-center">
      <span
        className="h-8 w-8 animate-spin rounded-full border-2 border-transparent"
        style={{ borderTopColor: "var(--tg-accent)", borderRightColor: "var(--tg-accent)" }}
      />
      <p className="text-[13px]" style={{ color: "var(--tg-hint)" }}>
        Проверяем данные Telegram…
      </p>
    </div>
  ) : game ? (
    <GameView
      game={game}
      profile={profile}
      inviteLink={inviteLink}
      busy={busy}
      onBack={backToLobby}
      onMove={(from, to, promotion) => void makeMove(from, to, promotion)}
      onResign={() => void resign()}
      onCancelWaiting={() => void cancelWaiting()}
      onRematch={rematch}
      onInvite={() => void shareInvite()}
    />
  ) : (
    <>
      {header}
      <main className="tg-scroll min-h-0 flex-1 overflow-y-auto px-4 pb-5 pt-4">
        {tab === "play" && (
          <LobbyView
            profile={profile}
            games={games}
            searching={searching}
            busy={busy}
            onRanked={() => void startRanked()}
            onFriendly={() => void createFriendly()}
            onJoinCode={(code) => void joinByCode(code)}
            onOpenGame={(gameId) => void openGameById(gameId)}
            onShowHistory={() => setTab("history")}
          />
        )}

        {tab === "history" && (
          <div className="tg-rise">
            <h2 className="mb-2 px-1 text-[15px] font-semibold">История партий</h2>
            <GamesList games={games} onOpenGame={(gameId) => void openGameById(gameId)} />
          </div>
        )}

        {tab === "shop" && (
          <ShopView
            profile={profile}
            ownedSkins={ownedSkins}
            busy={busy}
            onBuy={(skinId) => void buySkin(skinId)}
            onEquip={(skinId) => void equipSkin(skinId)}
          />
        )}
      </main>

      <nav
        className="grid shrink-0 grid-cols-3 gap-1 px-3 py-2"
        style={{ borderTop: "1px solid var(--tg-border)" }}
      >
        <TabButton
          active={tab === "play"}
          onClick={() => setTab("play")}
          icon={<ChessIcon className="h-[18px] w-[18px]" />}
          label="Игра"
        />
        <TabButton
          active={tab === "shop"}
          onClick={() => setTab("shop")}
          icon={<ShopIcon className="h-[18px] w-[18px]" />}
          label="Магазин"
        />
        <TabButton
          active={tab === "history"}
          onClick={() => setTab("history")}
          icon={<HistoryIcon className="h-[18px] w-[18px]" />}
          label="Партии"
          badge={games.length > 0 ? games.length : undefined}
        />
      </nav>
    </>
  );

  const toasts = (
    <>
      {error && (
        <div
          className="tg-rise absolute inset-x-4 bottom-[68px] z-30 flex items-start gap-2 rounded-xl px-3 py-2.5 text-[12.5px] font-medium text-white shadow-xl"
          style={{ background: "var(--tg-danger)" }}
        >
          <span className="flex-1">{error}</span>
          <button type="button" onClick={() => setError(null)} aria-label="Закрыть" className="shrink-0 opacity-80">
            ✕
          </button>
        </div>
      )}
      {notice && (
        <div
          className="tg-rise absolute inset-x-4 top-3 z-30 flex items-start gap-2 rounded-xl px-3 py-2.5 text-[12.5px] leading-relaxed shadow-xl"
          style={{
            background: "color-mix(in srgb, var(--tg-accent) 22%, var(--tg-bg))",
            color: "var(--tg-text)",
          }}
        >
          <span aria-hidden="true">ℹ️</span>
          <p className="flex-1">{notice}</p>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Скрыть уведомление"
            className="shrink-0 opacity-70"
          >
            ✕
          </button>
        </div>
      )}
    </>
  );

  const queueOverlay = searching && queue ? (
    <div
      className="tg-rise absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 px-6 text-center"
      style={{ background: "color-mix(in srgb, var(--tg-bg) 88%, transparent)", backdropFilter: "blur(6px)" }}
    >
      <span
        className="h-10 w-10 animate-spin rounded-full border-[3px] border-transparent"
        style={{ borderTopColor: "var(--tg-accent)", borderRightColor: "var(--tg-accent)" }}
      />
      <p className="text-[18px] font-semibold">Ищем соперника…</p>
      <p className="text-[13px]" style={{ color: "var(--tg-hint)" }}>
        Ваш ELO {profile?.elo ?? "—"} · окно ±{queue.window} · ждём {queue.waitedSeconds} с
      </p>
      <p className="text-[12px]" style={{ color: "var(--tg-hint)" }}>
        Игроков в очереди: {queue.queueSize}
      </p>
      <button
        type="button"
        onClick={() => void cancelQueue()}
        className="mt-2 rounded-xl px-5 py-2.5 text-[13px] font-semibold transition active:scale-95"
        style={{ background: "var(--tg-card)", color: "var(--tg-text)" }}
      >
        Отменить поиск
      </button>
    </div>
  ) : null;

  const shell = (
    <div
      className="relative flex h-full min-h-0 flex-col"
      style={{ background: "var(--tg-bg)", color: "var(--tg-text)" }}
    >
      {content}
      {toasts}
      {queueOverlay}
      {rankUp && (
        <RankUpOverlay
          fromLevel={rankUp.fromLevel}
          toLevel={rankUp.toLevel}
          elo={rankUp.elo}
          prevElo={rankUp.prevElo}
          onClose={closeRankUp}
        />
      )}
    </div>
  );

  if (isTelegram) {
    return <div className="h-dvh w-full overflow-hidden">{shell}</div>;
  }

  return (
    <div className="min-h-dvh px-4 py-6 sm:px-6 lg:py-10">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-8 lg:flex-row lg:items-start lg:justify-center lg:gap-14">
        <div
          className="h-[min(820px,calc(100dvh-3rem))] w-full max-w-[410px] shrink-0 overflow-hidden rounded-[30px] ring-1 ring-white/10"
          style={{ boxShadow: "var(--tg-shadow)" }}
        >
          {shell}
        </div>
        <InfoPanel />
      </div>
    </div>
  );
}

function Avatar({ profile }: { profile: ProfileDTO | null }) {
  const initials = ((profile?.firstName?.[0] ?? "Г") + (profile?.lastName?.[0] ?? "")).toUpperCase() || "Г";

  if (profile?.photoUrl) {
    return (
      <div
        role="img"
        aria-label={`Аватар ${profile.firstName}`}
        className="h-11 w-11 shrink-0 rounded-full bg-cover bg-center"
        style={{
          backgroundImage: `url(${profile.photoUrl})`,
          boxShadow: "0 0 0 1px color-mix(in srgb, var(--tg-text) 12%, transparent)",
        }}
      />
    );
  }

  return (
    <div
      className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-[15px] font-semibold text-white"
      style={{ background: "linear-gradient(135deg,#54a9eb,#7c5cff)" }}
      aria-hidden="true"
    >
      {initials}
    </div>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  label,
  badge,
}: {
  active: boolean;
  onClick: () => void;
  icon: ReactNode;
  label: string;
  badge?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center justify-center gap-2 rounded-xl py-2.5 text-[13px] font-medium transition active:scale-[0.98]"
      style={
        active
          ? {
              background: "color-mix(in srgb, var(--tg-accent) 16%, transparent)",
              color: "var(--tg-accent)",
            }
          : { color: "var(--tg-hint)" }
      }
    >
      {icon}
      <span>{label}</span>
      {badge !== undefined && (
        <span
          className="rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none"
          style={{ background: "var(--tg-accent)", color: "var(--tg-on-accent)" }}
        >
          {badge}
        </span>
      )}
    </button>
  );
}
