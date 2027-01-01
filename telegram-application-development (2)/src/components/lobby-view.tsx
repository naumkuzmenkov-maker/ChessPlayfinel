"use client";

import { useState, type ReactNode } from "react";
import RankBadge from "@/components/rank-badge";
import { COIN_RULES } from "@/lib/economy";
import { rankOf } from "@/lib/ranks";
import type { GameSummaryDTO, ProfileDTO } from "@/lib/types";

type Props = {
  profile: ProfileDTO;
  games: GameSummaryDTO[];
  searching: boolean;
  busy: boolean;
  onRanked: () => void;
  onFriendly: () => void;
  onJoinCode: (code: string) => void;
  onOpenGame: (gameId: number) => void;
  onShowHistory: () => void;
};

function outcomeLabel(outcome: GameSummaryDTO["outcome"]): string {
  if (outcome === "win") return "победа";
  if (outcome === "loss") return "поражение";
  if (outcome === "draw") return "ничья";
  return "в игре";
}

function outcomeColor(outcome: GameSummaryDTO["outcome"]): string {
  if (outcome === "win") return "var(--tg-success)";
  if (outcome === "loss") return "var(--tg-danger)";
  if (outcome === "draw") return "var(--tg-hint)";
  return "var(--tg-accent)";
}

function shortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const day = String(date.getUTCDate()).padStart(2, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const hours = String(date.getUTCHours()).padStart(2, "0");
  const minutes = String(date.getUTCMinutes()).padStart(2, "0");
  return `${day}.${month} ${hours}:${minutes}`;
}

export function GamesList({
  games,
  onOpenGame,
}: {
  games: GameSummaryDTO[];
  onOpenGame: (gameId: number) => void;
}) {
  if (games.length === 0) {
    return (
      <div
        className="rounded-2xl px-4 py-8 text-center"
        style={{ background: "var(--tg-card)" }}
      >
        <p className="text-[26px]" aria-hidden="true">
          ♟️
        </p>
        <p className="mt-2 text-[14px] font-semibold">Партий пока нет</p>
        <p className="mt-1 text-[12.5px]" style={{ color: "var(--tg-hint)" }}>
          Сыграйте рейтинговую партию или пригласите друга — история появится здесь.
        </p>
      </div>
    );
  }

  return (
    <ul className="space-y-2">
      {games.map((game) => (
        <li key={game.id}>
          <button
            type="button"
            onClick={() => onOpenGame(game.id)}
            className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition active:scale-[0.99]"
            style={{ background: "var(--tg-card)" }}
          >
            <span
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[13px] font-bold"
              style={{
                background: "var(--tg-card-hover)",
                color: outcomeColor(game.outcome),
              }}
            >
              {game.outcome === "win" ? "🏆" : game.outcome === "loss" ? "💔" : game.outcome === "draw" ? "🤝" : "⏳"}
            </span>

            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13.5px] font-semibold">
                {game.opponentName}
              </span>
              <span className="block truncate text-[11px]" style={{ color: "var(--tg-hint)" }}>
                {game.mode === "ranked" ? "рейтинг" : "друзья"} · {outcomeLabel(game.outcome)} ·{" "}
                {shortDate(game.createdAt)}
              </span>
            </span>

            <span className="flex shrink-0 flex-col items-end gap-1 text-[11.5px] font-semibold">
              {typeof game.eloDelta === "number" && game.eloDelta !== 0 && (
                <span style={{ color: game.eloDelta > 0 ? "var(--tg-success)" : "var(--tg-danger)" }}>
                  {game.eloDelta > 0 ? "+" : ""}
                  {game.eloDelta} ELO
                </span>
              )}
              {typeof game.coinDelta === "number" && game.coinDelta !== 0 && (
                <span style={{ color: game.coinDelta > 0 ? "#ffc93c" : "var(--tg-danger)" }}>
                  {game.coinDelta > 0 ? "+" : ""}
                  {game.coinDelta} 🪙
                </span>
              )}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

export default function LobbyView({
  profile,
  games,
  searching,
  busy,
  onRanked,
  onFriendly,
  onJoinCode,
  onOpenGame,
  onShowHistory,
}: Props) {
  const [code, setCode] = useState("");

  const total = profile.wins + profile.losses + profile.draws;
  const winRate = total > 0 ? Math.round((profile.wins / total) * 100) : 0;
  const rank = rankOf(profile.elo);

  return (
    <div className="tg-rise">
      {/* Ранг игрока */}
      <section
        className="relative overflow-hidden rounded-2xl p-4"
        style={{
          background: `linear-gradient(135deg, ${rank.glow} 0%, var(--tg-card) 68%)`,
        }}
      >
        <div className="flex items-center gap-3.5">
          <RankBadge level={rank.level} size="md" glow />
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ color: "var(--tg-hint)" }}>
              Ваш ранг
            </p>
            <p className="text-[20px] font-semibold leading-tight">{rank.label}</p>
            <p className="text-[12.5px] font-medium" style={{ color: rank.border }}>
              {rank.tierTitle}
            </p>
            <p className="text-[12px]" style={{ color: "var(--tg-hint)" }}>
              ELO {profile.elo} · рейтинговых игр {profile.ratedGames}
            </p>
          </div>
        </div>

        <div className="mt-3.5">
          <div
            className="flex items-center justify-between text-[11.5px]"
            style={{ color: "var(--tg-hint)" }}
          >
            <span>
              {rank.nextLevel && rank.eloToNext !== null
                ? `До уровня ${rank.nextLevel}: ${rank.eloToNext} ELO`
                : "Максимальный уровень"}
            </span>
            <span>{Math.round(rank.progress * 100)}%</span>
          </div>
          <div
            className="mt-1.5 h-2 w-full overflow-hidden rounded-full"
            style={{ background: "color-mix(in srgb, var(--tg-text) 12%, transparent)" }}
          >
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${Math.max(3, Math.round(rank.progress * 100))}%`,
                background: `linear-gradient(90deg, ${rank.from}, ${rank.to})`,
              }}
            />
          </div>
          {rank.level === 1 && (
            <p className="mt-1.5 text-[11px]" style={{ color: "var(--tg-hint)" }}>
              Первый ранг не теряется: рейтинг не опускается ниже {rank.floorElo} ELO.
            </p>
          )}
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2">
          <Stat label="Побед" value={profile.wins} color="var(--tg-success)" />
          <Stat label="Ничьих" value={profile.draws} />
          <Stat label="Поражений" value={profile.losses} color="var(--tg-danger)" />
        </div>
        <p className="mt-2.5 text-[11.5px]" style={{ color: "var(--tg-hint)" }}>
          Винрейт {winRate}% · всего партий {total}
        </p>
      </section>

      {/* Рейтинговая партия */}
      <section className="mt-3 rounded-2xl p-4" style={{ background: "var(--tg-card)" }}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[15px] font-semibold">Рейтинговая партия</p>
            <p className="mt-1 text-[12.5px] leading-relaxed" style={{ color: "var(--tg-hint)" }}>
              Подберём соперника по ELO: сначала ±100, дальше окно расширяется.
            </p>
          </div>
          <span className="shrink-0 text-[24px]" aria-hidden="true">
            ⚔️
          </span>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5 text-[11.5px]">
          <Chip>Победа: +ELO, +{COIN_RULES.rankedWin} 🪙</Chip>
          <Chip>Ничья: ±ELO, +{COIN_RULES.rankedDraw} 🪙</Chip>
          <Chip danger>Поражение: −ELO, налог {COIN_RULES.rankedLoss} 🪙</Chip>
        </div>

        <button
          type="button"
          onClick={onRanked}
          disabled={busy || searching}
          className="mt-3.5 w-full rounded-xl px-4 py-3 text-[14px] font-semibold transition active:scale-[0.98] disabled:opacity-50"
          style={{ background: "var(--tg-accent)", color: "var(--tg-on-accent)" }}
        >
          {searching ? "Ищем соперника…" : "Найти соперника"}
        </button>
      </section>

      {/* Игра с другом */}
      <section className="mt-3 rounded-2xl p-4" style={{ background: "var(--tg-card)" }}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-[15px] font-semibold">Партия с другом</p>
            <p className="mt-1 text-[12.5px] leading-relaxed" style={{ color: "var(--tg-hint)" }}>
              Создайте приглашение и отправьте ссылку. Рейтинг не меняется, за победу +{COIN_RULES.friendlyWin} 🪙.
            </p>
          </div>
          <span className="shrink-0 text-[24px]" aria-hidden="true">
            🤝
          </span>
        </div>

        <button
          type="button"
          onClick={onFriendly}
          disabled={busy}
          className="mt-3.5 w-full rounded-xl px-4 py-3 text-[14px] font-semibold transition active:scale-[0.98] disabled:opacity-50"
          style={{ background: "var(--tg-card-hover)" }}
        >
          Создать приглашение
        </button>

        <div className="mt-2.5 flex items-center gap-2">
          <input
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase().slice(0, 6))}
            placeholder="Код партии"
            className="min-w-0 flex-1 rounded-xl px-3.5 py-2.5 text-center text-[14px] tracking-[0.2em] outline-none placeholder:tracking-normal placeholder:opacity-45"
            style={{ background: "var(--tg-card-hover)", color: "var(--tg-text)" }}
          />
          <button
            type="button"
            disabled={busy || code.trim().length < 4}
            onClick={() => {
              onJoinCode(code.trim());
              setCode("");
            }}
            className="shrink-0 rounded-xl px-3.5 py-2.5 text-[13px] font-semibold transition active:scale-95 disabled:opacity-40"
            style={{
              background: "color-mix(in srgb, var(--tg-accent) 18%, transparent)",
              color: "var(--tg-accent)",
            }}
          >
            Войти
          </button>
        </div>
      </section>

      {/* Последние партии */}
      <section className="mt-4">
        <div className="mb-2 flex items-center justify-between px-1">
          <p className="text-[13px] font-semibold">Последние партии</p>
          {games.length > 0 && (
            <button
              type="button"
              onClick={onShowHistory}
              className="text-[12px] font-medium"
              style={{ color: "var(--tg-accent)" }}
            >
              Все
            </button>
          )}
        </div>
        <GamesList games={games.slice(0, 4)} onOpenGame={onOpenGame} />
      </section>
    </div>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color?: string }) {
  return (
    <div
      className="rounded-xl px-2 py-2 text-center"
      style={{ background: "color-mix(in srgb, var(--tg-text) 7%, transparent)" }}
    >
      <p className="text-[17px] font-semibold leading-none" style={color ? { color } : undefined}>
        {value}
      </p>
      <p className="mt-1 text-[11px]" style={{ color: "var(--tg-hint)" }}>
        {label}
      </p>
    </div>
  );
}

function Chip({ children, danger = false }: { children: ReactNode; danger?: boolean }) {
  return (
    <span
      className="rounded-full px-2.5 py-1 font-medium"
      style={{
        background: danger
          ? "color-mix(in srgb, var(--tg-danger) 14%, transparent)"
          : "color-mix(in srgb, var(--tg-text) 7%, transparent)",
        color: danger ? "var(--tg-danger)" : "var(--tg-hint)",
      }}
    >
      {children}
    </span>
  );
}
