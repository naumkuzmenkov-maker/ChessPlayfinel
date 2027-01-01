"use client";

import { useState } from "react";
import Board from "@/components/board";
import RankBadge from "@/components/rank-badge";
import { rankOf } from "@/lib/ranks";
import type { GameDTO, ProfileDTO, Side } from "@/lib/types";

type Props = {
  game: GameDTO;
  profile: ProfileDTO;
  inviteLink: string;
  busy: boolean;
  onBack: () => void;
  onMove: (from: string, to: string, promotion?: string) => void;
  onResign: () => void;
  onCancelWaiting: () => void;
  onRematch: () => void;
  onInvite: () => void;
};

export default function GameView({
  game,
  profile,
  inviteLink,
  busy,
  onBack,
  onMove,
  onResign,
  onCancelWaiting,
  onRematch,
  onInvite,
}: Props) {
  const [confirmResign, setConfirmResign] = useState(false);

  const myColor: Side = game.myColor ?? "w";
  const mePlayer = myColor === "w" ? game.white : game.black;
  const opponent = myColor === "w" ? game.black : game.white;
  const isMyTurn = game.status === "active" && game.turn === myColor;
  const interactive = isMyTurn && !busy;

  const outcome: "win" | "loss" | "draw" | null =
    game.result && game.myColor
      ? game.result === "draw"
        ? "draw"
        : (game.result === "white") === (game.myColor === "w")
          ? "win"
          : "loss"
      : null;

  const statusLabel =
    game.status === "waiting"
      ? "Ждём соперника"
      : game.status === "finished"
        ? "Партия завершена"
        : isMyTurn
          ? "Ваш ход"
          : "Ход соперника";

  const pairs: { number: number; white?: string; black?: string }[] = [];
  game.moves.forEach((move, index) => {
    const number = Math.floor(index / 2) + 1;
    const entry = index % 2 === 0 ? { number, white: move.san } : { number, black: move.san };
    if (index % 2 === 0) pairs.push(entry);
    else {
      const last = pairs[pairs.length - 1];
      if (last) last.black = move.san;
    }
  });

  return (
    <div className="relative flex h-full min-h-0 flex-col">
      <header
        className="flex shrink-0 items-center gap-2 px-3 py-2.5"
        style={{ borderBottom: "1px solid var(--tg-border)" }}
      >
        <button
          type="button"
          onClick={onBack}
          aria-label="Назад в лобби"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[17px] transition active:scale-90"
          style={{ background: "var(--tg-card)" }}
        >
          ←
        </button>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[14px] font-semibold leading-tight">
            {game.mode === "ranked" ? "Рейтинговая партия" : "Партия с другом"}
          </p>
          <p className="truncate text-[11.5px]" style={{ color: "var(--tg-hint)" }}>
            {statusLabel}
            {game.mode === "ranked" && game.status === "active" ? " · ELO на кону" : ""}
          </p>
        </div>
        <span
          className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold"
          style={{
            background: "color-mix(in srgb, var(--tg-accent) 16%, transparent)",
            color: "var(--tg-accent)",
          }}
        >
          {game.mode === "ranked" ? "Рейтинг" : "Друзья"}
        </span>
      </header>

      <div className="tg-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-4 pt-3">
        {/* Соперник */}
        <PlayerRow
          name={opponent ? opponent.firstName : "Ожидаем соперника"}
          elo={opponent?.elo ?? null}
          active={game.status === "active" && !isMyTurn}
          side={myColor === "w" ? "b" : "w"}
        />

        {/* Ожидание соперника / результат */}
        {game.status === "waiting" && (
          <section
            className="tg-rise mt-3 rounded-2xl p-3.5"
            style={{ background: "var(--tg-card)" }}
          >
            <p className="text-[14px] font-semibold">Партия создана — пригласите друга</p>
            <p className="mt-1 text-[12.5px] leading-relaxed" style={{ color: "var(--tg-hint)" }}>
              Отправьте ссылку или код. Друг откроет её, войдёт в игру, и партия начнётся.
            </p>
            <div className="mt-3 flex items-center gap-2">
              <code
                className="flex-1 rounded-xl px-3 py-2.5 text-center text-[17px] font-bold tracking-[0.2em]"
                style={{ background: "var(--tg-card-hover)" }}
              >
                {game.code}
              </code>
              <button
                type="button"
                onClick={onInvite}
                className="rounded-xl px-3.5 py-2.5 text-[13px] font-semibold transition active:scale-95"
                style={{ background: "var(--tg-accent)", color: "var(--tg-on-accent)" }}
              >
                Пригласить
              </button>
            </div>
            <p
              className="mt-2 truncate text-[11px]"
              style={{ color: "var(--tg-hint)" }}
              title={inviteLink}
            >
              {inviteLink}
            </p>
          </section>
        )}

        {game.status === "finished" && outcome && (
          <section
            className="tg-rise mt-3 rounded-2xl p-3.5"
            style={{ background: "var(--tg-card)" }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[19px] font-semibold leading-none">
                  {outcome === "win" ? "Победа! 🏆" : outcome === "loss" ? "Поражение" : "Ничья 🤝"}
                </p>
                <p className="mt-1.5 text-[12.5px]" style={{ color: "var(--tg-hint)" }}>
                  {game.resultReason ?? "Партия завершена"}
                  {game.mode === "friendly" ? " · без рейтинга" : ""}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1.5">
                {game.eloDelta !== null && game.eloDelta !== 0 && (
                  <span
                    className="rounded-full px-2.5 py-1 text-[12px] font-semibold"
                    style={{
                      background:
                        game.eloDelta > 0
                          ? "color-mix(in srgb, var(--tg-success) 18%, transparent)"
                          : "color-mix(in srgb, var(--tg-danger) 18%, transparent)",
                      color: game.eloDelta > 0 ? "var(--tg-success)" : "var(--tg-danger)",
                    }}
                  >
                    ELO {game.eloDelta > 0 ? "+" : ""}
                    {game.eloDelta}
                  </span>
                )}
                {game.coinDelta !== null && game.coinDelta !== 0 && (
                  <span
                    className="rounded-full px-2.5 py-1 text-[12px] font-semibold"
                    style={{
                      background:
                        game.coinDelta > 0
                          ? "color-mix(in srgb, #ffc93c 20%, transparent)"
                          : "color-mix(in srgb, var(--tg-danger) 18%, transparent)",
                      color: game.coinDelta > 0 ? "#ffc93c" : "var(--tg-danger)",
                    }}
                  >
                    🪙 {game.coinDelta > 0 ? "+" : ""}
                    {game.coinDelta}
                  </span>
                )}
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onRematch}
                disabled={busy}
                className="rounded-xl px-3 py-2.5 text-[13px] font-semibold transition active:scale-95 disabled:opacity-50"
                style={{ background: "var(--tg-accent)", color: "var(--tg-on-accent)" }}
              >
                Ещё партия
              </button>
              <button
                type="button"
                onClick={onBack}
                className="rounded-xl px-3 py-2.5 text-[13px] font-medium transition active:scale-95"
                style={{ background: "var(--tg-card-hover)" }}
              >
                В лобби
              </button>
            </div>
          </section>
        )}

        {/* Доска */}
        <div className="mx-auto mt-3 w-full max-w-[440px]">
          <Board
            fen={game.fen}
            orientation={myColor}
            myColor={game.myColor}
            interactive={interactive}
            lastMove={game.lastMove ? { from: game.lastMove.from, to: game.lastMove.to } : null}
            pieceSkinId={profile.pieceSkin}
            boardSkinId={profile.boardSkin}
            onMove={onMove}
          />
        </div>

        {/* Я */}
        <PlayerRow
          name={`${mePlayer?.firstName ?? profile.firstName} (вы)`}
          elo={mePlayer?.elo ?? profile.elo}
          active={isMyTurn}
          side={myColor}
        />

        {/* Нотации ходов */}
        {pairs.length > 0 && (
          <div className="tg-scroll mt-3 flex gap-1.5 overflow-x-auto pb-1">
            {pairs.map((pair) => (
              <span
                key={pair.number}
                className="shrink-0 whitespace-nowrap rounded-lg px-2 py-1 text-[12px]"
                style={{ background: "var(--tg-card)", color: "var(--tg-text)" }}
              >
                <span style={{ color: "var(--tg-hint)" }}>{pair.number}.</span> {pair.white}
                {pair.black ? ` ${pair.black}` : ""}
              </span>
            ))}
          </div>
        )}

        {/* Действия */}
        {game.status === "waiting" ? (
          <button
            type="button"
            onClick={onCancelWaiting}
            disabled={busy}
            className="mt-3 w-full rounded-xl px-3 py-2.5 text-[13px] font-medium transition active:scale-95 disabled:opacity-50"
            style={{ background: "var(--tg-card-hover)", color: "var(--tg-hint)" }}
          >
            Отменить партию
          </button>
        ) : game.status === "active" ? (
          <button
            type="button"
            onClick={() => {
              if (confirmResign) {
                setConfirmResign(false);
                onResign();
              } else {
                setConfirmResign(true);
              }
            }}
            disabled={busy}
            className="mt-3 w-full rounded-xl px-3 py-2.5 text-[13px] font-medium transition active:scale-95 disabled:opacity-50"
            style={{
              background: confirmResign
                ? "color-mix(in srgb, var(--tg-danger) 22%, transparent)"
                : "var(--tg-card-hover)",
              color: confirmResign ? "var(--tg-danger)" : "var(--tg-hint)",
            }}
          >
            {confirmResign ? "Нажмите ещё раз, чтобы сдаться" : "Сдаться"}
          </button>
        ) : null}

        {/* Подсказка о ранге соперника */}
        {opponent && game.mode === "ranked" && game.status === "active" && (
          <p className="mt-3 text-center text-[11.5px]" style={{ color: "var(--tg-hint)" }}>
            Соперник: {rankOf(opponent.elo).label} · {rankOf(opponent.elo).tierTitle} · ELO{" "}
            {opponent.elo}
          </p>
        )}
      </div>
    </div>
  );
}

function PlayerRow({
  name,
  elo,
  active,
  side,
}: {
  name: string;
  elo: number | null;
  active: boolean;
  side: Side;
}) {
  const rank = elo !== null ? rankOf(elo) : null;
  return (
    <div
      className="mt-3 flex items-center gap-2.5 rounded-xl px-3 py-2"
      style={{
        background: "var(--tg-card)",
        boxShadow: active ? "0 0 0 1.5px var(--tg-accent)" : "none",
      }}
    >
      <span
        className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-[13px] font-bold"
        style={{
          background: side === "w" ? "#eef2f7" : "#1b2430",
          color: side === "w" ? "#1b2430" : "#eef2f7",
        }}
        aria-hidden="true"
      >
        {side === "w" ? "♔" : "♚"}
      </span>
      {rank && <RankBadge level={rank.level} size="sm" />}
      <div className="min-w-0 flex-1">
        <p className="truncate text-[13.5px] font-semibold leading-tight">{name}</p>
        <p className="truncate text-[11px]" style={{ color: "var(--tg-hint)" }}>
          {elo !== null && rank ? `ELO ${elo} · ${rank.label}` : "рейтинг появится после входа"}
        </p>
      </div>
      {active && (
        <span className="flex shrink-0 items-center gap-1.5 text-[11px] font-medium" style={{ color: "var(--tg-accent)" }}>
          <span
            className="h-1.5 w-1.5 animate-pulse rounded-full"
            style={{ background: "var(--tg-accent)" }}
          />
          ходит
        </span>
      )}
    </div>
  );
}
