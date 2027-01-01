import type { StoredMove } from "@/db/schema";

export type GameMode = "friendly" | "ranked";
export type GameStatus = "waiting" | "active" | "finished";
export type Side = "w" | "b";
export type GameResult = "white" | "black" | "draw";
export type AuthMode = "telegram" | "guest";

export type ProfileDTO = {
  id: number;
  telegramId: number | null;
  firstName: string;
  lastName: string | null;
  username: string | null;
  photoUrl: string | null;
  isPremium: boolean;
  elo: number;
  coins: number;
  wins: number;
  losses: number;
  draws: number;
  ratedGames: number;
  pieceSkin: string;
  boardSkin: string;
};

export type AuthResponse = {
  ok: true;
  mode: AuthMode;
  profile: ProfileDTO;
  ownedSkins: string[];
};

export type PlayerDTO = {
  id: number;
  firstName: string;
  username: string | null;
  elo: number;
};

export type MoveDTO = { from: string; to: string; san: string };

export type GameDTO = {
  id: number;
  code: string;
  mode: GameMode;
  status: GameStatus;
  fen: string;
  turn: Side;
  moves: MoveDTO[];
  white: PlayerDTO | null;
  black: PlayerDTO | null;
  myColor: Side | null;
  result: GameResult | null;
  resultReason: string | null;
  /** изменение рейтинга и монет именно для меня */
  eloDelta: number | null;
  coinDelta: number | null;
  opponentEloDelta: number | null;
  lastMove: MoveDTO | null;
  version: number;
  createdAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  /** сдался ли соперник (для текста результата) */
  reasonText: string | null;
};

export type GameSummaryDTO = {
  id: number;
  code: string;
  mode: GameMode;
  status: GameStatus;
  myColor: Side | null;
  opponentName: string;
  result: GameResult | null;
  outcome: "win" | "loss" | "draw" | null;
  eloDelta: number | null;
  coinDelta: number | null;
  createdAt: string;
  finishedAt: string | null;
};

export type MeResponse = {
  ok: true;
  profile: ProfileDTO;
  ownedSkins: string[];
  games: GameSummaryDTO[];
};

export type MatchmakingState = {
  status: "idle" | "searching" | "matched";
  waitedSeconds: number;
  window: number;
  queueSize: number;
  game?: GameDTO;
};

export type ApiError = { ok: false; error: string; message?: string };

export function isGameMode(value: unknown): value is GameMode {
  return value === "friendly" || value === "ranked";
}

export function isStoredMoveArray(value: unknown): value is StoredMove[] {
  return Array.isArray(value);
}

export const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
