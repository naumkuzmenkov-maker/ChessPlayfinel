import { Chess } from "chess.js";
import type { StoredMove } from "@/db/schema";
import type { GameResult, Side } from "./types";

export type GameOverInfo =
  | { finished: true; result: GameResult; reason: string }
  | { finished: false; result: null; reason: null };

const NOT_OVER: GameOverInfo = { finished: false, result: null, reason: null };

/** Восстанавливаем позицию с полной историей — так работает правило трёх повторений. */
export function replayMoves(moves: StoredMove[]): Chess {
  const chess = new Chess();
  for (const move of moves) {
    try {
      chess.move({ from: move.from, to: move.to, promotion: move.promotion });
    } catch {
      break;
    }
  }
  return chess;
}

export function describePosition(chess: Chess): GameOverInfo {
  if (chess.isCheckmate()) {
    return {
      finished: true,
      result: chess.turn() === "w" ? "black" : "white",
      reason: "Мат",
    };
  }
  if (chess.isStalemate()) return { finished: true, result: "draw", reason: "Пат" };
  if (chess.isInsufficientMaterial()) {
    return { finished: true, result: "draw", reason: "Недостаточно материала" };
  }
  if (chess.isThreefoldRepetition()) {
    return { finished: true, result: "draw", reason: "Троекратное повторение" };
  }
  if (chess.isDraw()) return { finished: true, result: "draw", reason: "Правило 50 ходов" };
  return NOT_OVER;
}

export type MoveOutcome =
  | {
      ok: true;
      move: StoredMove;
      fen: string;
      turn: Side;
      over: GameOverInfo;
    }
  | { ok: false; error: string };

/** Применяет ход к истории партии и сообщает, закончилась ли игра. */
export function applyMoveToHistory(
  moves: StoredMove[],
  input: { from: string; to: string; promotion?: string },
): MoveOutcome {
  const chess = replayMoves(moves);
  const turn = chess.turn();

  let promotion: string | undefined;
  if (input.promotion && ["q", "r", "b", "n"].includes(input.promotion)) {
    promotion = input.promotion;
  }

  try {
    const move = chess.move({ from: input.from, to: input.to, promotion });
    const stored: StoredMove = {
      from: move.from,
      to: move.to,
      san: move.san,
      color: move.color === "b" ? "b" : "w",
    };
    if (move.promotion) stored.promotion = move.promotion;

    return {
      ok: true,
      move: stored,
      fen: chess.fen(),
      turn: chess.turn() === "b" ? "b" : "w",
      over: describePosition(chess),
    };
  } catch {
    return { ok: false, error: turn === "w" ? "illegal_move" : "illegal_move" };
  }
}

/** Правила превращения пешки: нужен ли выбор фигуры. */
export function needsPromotion(moves: StoredMove[], from: string, to: string): boolean {
  const chess = replayMoves(moves);
  try {
    const options = chess.moves({ verbose: true, square: from as never });
    return options.some((option) => option.to === to && Boolean(option.promotion));
  } catch {
    return false;
  }
}
