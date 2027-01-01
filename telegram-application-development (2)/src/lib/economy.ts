import type { GameMode } from "./types";

/** Коэффициент K: новички двигаются быстрее, опытные — плавнее. */
export function kFactor(elo: number, ratedGames: number): number {
  if (ratedGames < 10) return 40;
  if (elo < 2000) return 24;
  return 16;
}

export function expectedScore(myElo: number, opponentElo: number): number {
  return 1 / (1 + 10 ** ((opponentElo - myElo) / 400));
}

/** Изменение рейтинга за партию. score: 1 — победа, 0.5 — ничья, 0 — поражение. */
export function eloDelta(
  myElo: number,
  opponentElo: number,
  score: 0 | 0.5 | 1,
  ratedGames: number,
): number {
  const k = kFactor(myElo, ratedGames);
  const raw = k * (score - expectedScore(myElo, opponentElo));
  const rounded = Math.round(raw);
  if (score === 1) return Math.max(1, rounded);
  if (score === 0) return Math.min(-1, rounded);
  return rounded;
}

/** Экономика: награда за победу и налог за поражение (в монетах). */
export const COIN_RULES = {
  rankedWin: 60,
  rankedDraw: 15,
  rankedLoss: -30,
  friendlyWin: 15,
  friendlyDraw: 0,
  friendlyLoss: 0,
} as const;

export function coinDeltaFor(mode: GameMode, score: 0 | 0.5 | 1): number {
  if (mode === "ranked") {
    if (score === 1) return COIN_RULES.rankedWin;
    if (score === 0.5) return COIN_RULES.rankedDraw;
    return COIN_RULES.rankedLoss;
  }
  if (score === 1) return COIN_RULES.friendlyWin;
  if (score === 0.5) return COIN_RULES.friendlyDraw;
  return COIN_RULES.friendlyLoss;
}

export const START_COINS = 300;
/** Старт — на самой нижней границе 1-го ранга: ниже рейтинг уже не упадёт. */
export const START_ELO = 0;

/** Ширина окна подбора по рейтингу: расширяется, пока игрок ждёт. */
export function eloWindow(waitedSeconds: number): number {
  const steps = Math.floor(waitedSeconds / 10);
  return Math.min(600, 100 + steps * 100);
}
