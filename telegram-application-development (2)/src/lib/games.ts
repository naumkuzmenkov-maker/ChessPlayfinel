import { randomInt } from "node:crypto";
import { db } from "@/db";
import {
  games,
  matchmakingQueue,
  users,
  type GameRow,
  type StoredMove,
  type UserRow,
} from "@/db/schema";
import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import { applyMoveToHistory } from "./chess-rules";
import { coinDeltaFor, eloDelta, eloWindow } from "./economy";
import { ELO_FLOOR } from "./ranks";
import {
  START_FEN,
  type GameDTO,
  type GameMode,
  type GameResult,
  type GameStatus,
  type GameSummaryDTO,
  type MatchmakingState,
  type PlayerDTO,
  type Side,
} from "./types";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const MATCH_LOCK_KEY = 918273;

function randomCode(length = 6): string {
  let code = "";
  for (let index = 0; index < length; index += 1) {
    code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
  }
  return code;
}

function asMode(value: string): GameMode {
  return value === "ranked" ? "ranked" : "friendly";
}

function asStatus(value: string): GameStatus {
  return value === "active" ? "active" : value === "finished" ? "finished" : "waiting";
}

function asResult(value: string | null): GameResult | null {
  return value === "white" || value === "black" || value === "draw" ? value : null;
}

function toPlayerDTO(row: UserRow): PlayerDTO {
  return {
    id: row.id,
    firstName: row.firstName,
    username: row.username ?? null,
    elo: row.elo,
  };
}

function movesOf(row: GameRow): StoredMove[] {
  return Array.isArray(row.moves) ? row.moves : [];
}

export function toGameDTO(
  row: GameRow,
  viewerId: number,
  white: UserRow | null,
  black: UserRow | null,
): GameDTO {
  const myColor: Side | null =
    row.whiteUserId === viewerId ? "w" : row.blackUserId === viewerId ? "b" : null;
  const moves = movesOf(row);
  const last = moves.length > 0 ? moves[moves.length - 1] : null;

  const eloDelta =
    myColor === "w" ? row.whiteEloDelta : myColor === "b" ? row.blackEloDelta : null;
  const opponentEloDelta =
    myColor === "w" ? row.blackEloDelta : myColor === "b" ? row.whiteEloDelta : null;
  const coinDelta =
    myColor === "w" ? row.whiteCoinDelta : myColor === "b" ? row.blackCoinDelta : null;

  return {
    id: row.id,
    code: row.code,
    mode: asMode(row.mode),
    status: asStatus(row.status),
    fen: row.fen,
    turn: row.turn === "b" ? "b" : "w",
    moves: moves.map((move) => ({ from: move.from, to: move.to, san: move.san })),
    white: white ? toPlayerDTO(white) : null,
    black: black ? toPlayerDTO(black) : null,
    myColor,
    result: asResult(row.result),
    resultReason: row.resultReason ?? null,
    eloDelta,
    coinDelta,
    opponentEloDelta,
    lastMove: last ? { from: last.from, to: last.to, san: last.san } : null,
    version: row.version,
    createdAt: row.createdAt.toISOString(),
    startedAt: row.startedAt ? row.startedAt.toISOString() : null,
    finishedAt: row.finishedAt ? row.finishedAt.toISOString() : null,
    reasonText: row.resultReason ?? null,
  };
}

async function loadGameRow(gameId: number): Promise<GameRow | null> {
  const rows = await db.select().from(games).where(eq(games.id, gameId)).limit(1);
  return rows[0] ?? null;
}

async function loadUsersForGame(row: GameRow): Promise<{ white: UserRow | null; black: UserRow | null }> {
  const ids = [row.whiteUserId, row.blackUserId].filter((id): id is number => typeof id === "number");
  if (ids.length === 0) return { white: null, black: null };

  const rows = await db.select().from(users).where(inArray(users.id, ids));
  const map = new Map(rows.map((user) => [user.id, user]));
  return {
    white: row.whiteUserId ? map.get(row.whiteUserId) ?? null : null,
    black: row.blackUserId ? map.get(row.blackUserId) ?? null : null,
  };
}

export async function getGameDTO(gameId: number, viewerId: number): Promise<GameDTO | null> {
  const row = await loadGameRow(gameId);
  if (!row) return null;
  const { white, black } = await loadUsersForGame(row);
  return toGameDTO(row, viewerId, white, black);
}

export async function isParticipant(gameId: number, userId: number): Promise<boolean> {
  const row = await loadGameRow(gameId);
  if (!row) return false;
  return row.whiteUserId === userId || row.blackUserId === userId;
}

/* -------------------------------------------------------------------------- */
/*                                 Партии                                     */
/* -------------------------------------------------------------------------- */

export async function createFriendlyGame(userId: number): Promise<GameDTO> {
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const code = randomCode();
    const existing = await db.select({ id: games.id }).from(games).where(eq(games.code, code)).limit(1);
    if (existing.length > 0) continue;

    const [row] = await db
      .insert(games)
      .values({
        code,
        mode: "friendly",
        status: "waiting",
        whiteUserId: userId,
        fen: START_FEN,
        turn: "w",
      })
      .returning();

    const dto = await getGameDTO(row.id, userId);
    if (dto) return dto;
  }
  throw new Error("could_not_create_game");
}

export type JoinResult =
  | { ok: true; gameId: number }
  | { ok: false; error: "not_found" | "full" | "self" };

export async function joinGameByCode(rawCode: string, userId: number): Promise<JoinResult> {
  const code = rawCode.trim().toUpperCase();
  const rows = await db.select().from(games).where(eq(games.code, code)).limit(1);
  const row = rows[0];
  if (!row) return { ok: false, error: "not_found" };

  if (row.whiteUserId === userId || row.blackUserId === userId) {
    return { ok: true, gameId: row.id };
  }
  if (asStatus(row.status) !== "waiting" || row.blackUserId !== null) {
    return { ok: false, error: "full" };
  }

  const white = row.whiteUserId ? await loadUser(row.whiteUserId) : null;
  const black = await loadUser(userId);
  if (!black) return { ok: false, error: "not_found" };

  const [updated] = await db
    .update(games)
    .set({
      blackUserId: userId,
      status: "active",
      startedAt: new Date(),
      whiteEloBefore: white?.elo ?? null,
      blackEloBefore: black.elo,
      version: row.version + 1,
    })
    .where(and(eq(games.id, row.id), eq(games.status, "waiting"), sql`${games.blackUserId} is null`))
    .returning();

  if (!updated) return { ok: false, error: "full" };
  return { ok: true, gameId: updated.id };
}

async function loadUser(userId: number): Promise<UserRow | null> {
  const rows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  return rows[0] ?? null;
}

/**
 * Отмена партии без расчёта: либо соперник ещё не подключился,
 * либо не сделано ни одного хода (тогда рейтинг и монеты не трогаем).
 */
export async function cancelWaitingGame(gameId: number, userId: number): Promise<boolean> {
  const rows = await db
    .delete(games)
    .where(
      and(
        eq(games.id, gameId),
        or(eq(games.whiteUserId, userId), eq(games.blackUserId, userId)),
        or(
          and(eq(games.status, "waiting"), eq(games.whiteUserId, userId), sql`${games.blackUserId} is null`),
          and(eq(games.status, "active"), sql`jsonb_array_length(${games.moves}) = 0`),
        ),
      ),
    )
    .returning({ id: games.id });
  return rows.length > 0;
}

/* -------------------------------------------------------------------------- */
/*                            Ходы и завершение                               */
/* -------------------------------------------------------------------------- */

export type MoveResult =
  | { ok: true; game: GameDTO }
  | { ok: false; error: string; status: number };

export async function submitMove(
  gameId: number,
  userId: number,
  input: { from: string; to: string; promotion?: string },
): Promise<MoveResult> {
  const row = await loadGameRow(gameId);
  if (!row) return { ok: false, error: "not_found", status: 404 };
  if (row.whiteUserId !== userId && row.blackUserId !== userId) {
    return { ok: false, error: "not_a_player", status: 403 };
  }
  if (asStatus(row.status) !== "active") {
    return { ok: false, error: "game_not_active", status: 409 };
  }

  const myColor: Side = row.whiteUserId === userId ? "w" : "b";
  if ((row.turn === "b" ? "b" : "w") !== myColor) {
    return { ok: false, error: "not_your_turn", status: 409 };
  }

  const outcome = applyMoveToHistory(movesOf(row), input);
  if (!outcome.ok) return { ok: false, error: outcome.error, status: 400 };

  const moves = [...movesOf(row), outcome.move];
  const now = new Date();

  if (outcome.over.finished) {
    const finished = await finishGame(row, {
      moves,
      fen: outcome.fen,
      turn: outcome.turn,
      result: outcome.over.result,
      reason: outcome.over.reason,
      at: now,
    });
    if (!finished) return { ok: false, error: "game_already_finished", status: 409 };
    const dto = await getGameDTO(gameId, userId);
    if (!dto) return { ok: false, error: "not_found", status: 404 };
    return { ok: true, game: dto };
  }

  const [updated] = await db
    .update(games)
    .set({
      fen: outcome.fen,
      turn: outcome.turn,
      moves,
      lastMoveAt: now,
      version: row.version + 1,
    })
    .where(and(eq(games.id, row.id), eq(games.version, row.version), eq(games.status, "active")))
    .returning();

  if (!updated) return { ok: false, error: "state_changed", status: 409 };

  const dto = await getGameDTO(gameId, userId);
  if (!dto) return { ok: false, error: "not_found", status: 404 };
  return { ok: true, game: dto };
}

export async function resignGame(gameId: number, userId: number): Promise<MoveResult> {
  const row = await loadGameRow(gameId);
  if (!row) return { ok: false, error: "not_found", status: 404 };
  if (row.whiteUserId !== userId && row.blackUserId !== userId) {
    return { ok: false, error: "not_a_player", status: 403 };
  }
  if (asStatus(row.status) !== "active") {
    return { ok: false, error: "game_not_active", status: 409 };
  }

  const myColor: Side = row.whiteUserId === userId ? "w" : "b";
  const finished = await finishGame(row, {
    moves: movesOf(row),
    fen: row.fen,
    turn: row.turn === "b" ? "b" : "w",
    result: myColor === "w" ? "black" : "white",
    reason: "Сдача",
    at: new Date(),
  });
  if (!finished) return { ok: false, error: "game_already_finished", status: 409 };

  const dto = await getGameDTO(gameId, userId);
  if (!dto) return { ok: false, error: "not_found", status: 404 };
  return { ok: true, game: dto };
}

/**
 * Атомарно завершает партию (guard по статусу) и начисляет рейтинг/монеты.
 * Возвращает строку партии или null, если её уже завершил другой запрос.
 */
async function finishGame(
  row: GameRow,
  final: {
    moves: StoredMove[];
    fen: string;
    turn: Side;
    result: GameResult;
    reason: string;
    at: Date;
  },
): Promise<GameRow | null> {
  const [finished] = await db
    .update(games)
    .set({
      status: "finished",
      result: final.result,
      resultReason: final.reason,
      fen: final.fen,
      turn: final.turn,
      moves: final.moves,
      finishedAt: final.at,
      lastMoveAt: final.at,
      version: row.version + 1,
    })
    .where(and(eq(games.id, row.id), eq(games.status, "active")))
    .returning();

  if (!finished) return null;

  const payouts = await applyPayouts(finished);
  const [updated] = await db
    .update(games)
    .set(payouts)
    .where(eq(games.id, finished.id))
    .returning();

  return updated ?? finished;
}

function scoreFor(result: GameResult, side: Side): 0 | 0.5 | 1 {
  if (result === "draw") return 0.5;
  return (result === "white" && side === "w") || (result === "black" && side === "b") ? 1 : 0;
}

/** Считает ELO и монеты для обоих игроков и обновляет их профили. */
async function applyPayouts(game: GameRow) {
  const result = asResult(game.result);
  if (!result) {
    return {
      whiteEloDelta: 0,
      blackEloDelta: 0,
      whiteCoinDelta: 0,
      blackCoinDelta: 0,
    };
  }

  const mode = asMode(game.mode);
  const white = game.whiteUserId ? await loadUser(game.whiteUserId) : null;
  const black = game.blackUserId ? await loadUser(game.blackUserId) : null;

  let whiteElo = 0;
  let blackElo = 0;
  if (mode === "ranked" && white && black) {
    whiteElo = eloDelta(white.elo, black.elo, scoreFor(result, "w"), white.ratedGames);
    blackElo = eloDelta(black.elo, white.elo, scoreFor(result, "b"), black.ratedGames);
  }

  let whiteCoins = 0;
  let blackCoins = 0;
  if (white) whiteCoins = coinDeltaFor(mode, scoreFor(result, "w"));
  if (black) blackCoins = coinDeltaFor(mode, scoreFor(result, "b"));

  const applyTo = async (
    user: UserRow | null,
    eloChange: number,
    coinChange: number,
    side: Side,
  ) => {
    if (!user) return { eloDelta: 0, coinDelta: 0 };

    const score = scoreFor(result, side);
    // Пол: ниже первого ранга рейтинг не опускается даже при серии поражений.
    const nextElo = Math.max(ELO_FLOOR, user.elo + eloChange);
    const nextCoins = Math.max(0, user.coins + coinChange);

    await db
      .update(users)
      .set({
        elo: nextElo,
        coins: nextCoins,
        wins: user.wins + (score === 1 ? 1 : 0),
        losses: user.losses + (score === 0 ? 1 : 0),
        draws: user.draws + (score === 0.5 ? 1 : 0),
        ratedGames: user.ratedGames + (mode === "ranked" ? 1 : 0),
        lastSeenAt: new Date(),
      })
      .where(eq(users.id, user.id));

    return { eloDelta: nextElo - user.elo, coinDelta: nextCoins - user.coins };
  };

  const appliedWhite = await applyTo(white, whiteElo, whiteCoins, "w");
  const appliedBlack = await applyTo(black, blackElo, blackCoins, "b");

  return {
    whiteEloDelta: appliedWhite.eloDelta,
    blackEloDelta: appliedBlack.eloDelta,
    whiteCoinDelta: appliedWhite.coinDelta,
    blackCoinDelta: appliedBlack.coinDelta,
  };
}

/* -------------------------------------------------------------------------- */
/*                           Список моих партий                               */
/* -------------------------------------------------------------------------- */

export async function listMyGames(userId: number, limit = 20): Promise<GameSummaryDTO[]> {
  const rows = await db
    .select()
    .from(games)
    .where(or(eq(games.whiteUserId, userId), eq(games.blackUserId, userId)))
    .orderBy(desc(games.createdAt))
    .limit(limit);

  const opponentIds = rows
    .map((row) => (row.whiteUserId === userId ? row.blackUserId : row.whiteUserId))
    .filter((id): id is number => typeof id === "number");

  const opponentRows =
    opponentIds.length > 0
      ? await db.select().from(users).where(inArray(users.id, [...new Set(opponentIds)]))
      : [];
  const names = new Map(opponentRows.map((user) => [user.id, user.firstName]));

  return rows.map((row) => {
    const myColor: Side | null =
      row.whiteUserId === userId ? "w" : row.blackUserId === userId ? "b" : null;
    const opponentId = row.whiteUserId === userId ? row.blackUserId : row.whiteUserId;
    const result = asResult(row.result);

    let outcome: GameSummaryDTO["outcome"] = null;
    if (result && myColor) {
      outcome =
        result === "draw"
          ? "draw"
          : (result === "white" && myColor === "w") || (result === "black" && myColor === "b")
            ? "win"
            : "loss";
    }

    return {
      id: row.id,
      code: row.code,
      mode: asMode(row.mode),
      status: asStatus(row.status),
      myColor,
      opponentName: opponentId ? names.get(opponentId) ?? "Соперник" : "Ожидаем соперника",
      result,
      outcome,
      eloDelta: myColor === "w" ? row.whiteEloDelta : myColor === "b" ? row.blackEloDelta : null,
      coinDelta: myColor === "w" ? row.whiteCoinDelta : myColor === "b" ? row.blackCoinDelta : null,
      createdAt: row.createdAt.toISOString(),
      finishedAt: row.finishedAt ? row.finishedAt.toISOString() : null,
    };
  });
}

/* -------------------------------------------------------------------------- */
/*                        Рейтинговый подбор соперника                        */
/* -------------------------------------------------------------------------- */

export type PairResult = { matched: boolean; gameId?: number };

/**
 * Подбор соперника. Все операции сериализованы advisory-локом,
 * поэтому два игрока не могут создать две партии одновременно.
 */
export async function joinQueueAndPair(userId: number): Promise<PairResult> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${MATCH_LOCK_KEY})`);

    const meRows = await tx.select().from(users).where(eq(users.id, userId)).limit(1);
    const me = meRows[0];
    if (!me) return { matched: false };

    await tx
      .insert(matchmakingQueue)
      .values({ userId, elo: me.elo })
      .onConflictDoUpdate({ target: matchmakingQueue.userId, set: { elo: me.elo } });

    const queue = await tx.select().from(matchmakingQueue);
    const mine = queue.find((entry) => entry.userId === userId);
    if (!mine) return { matched: false };

    const now = Date.now();
    const myWaited = (now - mine.createdAt.getTime()) / 1000;

    const candidate = queue
      .filter((entry) => entry.userId !== userId)
      .map((entry) => ({
        entry,
        diff: Math.abs(entry.elo - mine.elo),
        waited: Math.max(myWaited, (now - entry.createdAt.getTime()) / 1000),
      }))
      .filter((item) => item.diff <= eloWindow(item.waited))
      .sort((a, b) => a.diff - b.diff)[0];

    if (!candidate) return { matched: false };

    const opponentRows = await tx
      .select()
      .from(users)
      .where(eq(users.id, candidate.entry.userId))
      .limit(1);
    const opponent = opponentRows[0];
    if (!opponent) return { matched: false };

    const meIsWhite = randomInt(2) === 0;
    const whiteId = meIsWhite ? me.id : opponent.id;
    const blackId = meIsWhite ? opponent.id : me.id;

    let code = randomCode();
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const clash = await tx.select({ id: games.id }).from(games).where(eq(games.code, code)).limit(1);
      if (clash.length === 0) break;
      code = randomCode();
    }

    const startedAt = new Date();
    const [game] = await tx
      .insert(games)
      .values({
        code,
        mode: "ranked",
        status: "active",
        whiteUserId: whiteId,
        blackUserId: blackId,
        fen: START_FEN,
        turn: "w",
        startedAt,
        whiteEloBefore: meIsWhite ? me.elo : opponent.elo,
        blackEloBefore: meIsWhite ? opponent.elo : me.elo,
      })
      .returning();

    await tx
      .delete(matchmakingQueue)
      .where(inArray(matchmakingQueue.userId, [userId, candidate.entry.userId]));

    return { matched: true, gameId: game.id };
  });
}

export async function leaveQueue(userId: number): Promise<void> {
  await db.delete(matchmakingQueue).where(eq(matchmakingQueue.userId, userId));
}

export async function matchmakingStatus(userId: number): Promise<MatchmakingState> {
  const queueRows = await db.select().from(matchmakingQueue);
  const mine = queueRows.find((entry) => entry.userId === userId);

  let matchedGameId: number | undefined;
  if (mine) {
    const pair = await joinQueueAndPair(userId);
    if (pair.matched && pair.gameId) matchedGameId = pair.gameId;
  }

  if (!matchedGameId) {
    const fresh = await db
      .select()
      .from(games)
      .where(
        and(
          eq(games.mode, "ranked"),
          or(eq(games.whiteUserId, userId), eq(games.blackUserId, userId)),
          inArray(games.status, ["waiting", "active"]),
          sql`${games.createdAt} > now() - interval '4 minutes'`,
        ),
      )
      .orderBy(desc(games.createdAt))
      .limit(1);
    if (fresh.length > 0) matchedGameId = fresh[0].id;
  }

  if (matchedGameId) {
    const game = await getGameDTO(matchedGameId, userId);
    if (game) {
      return { status: "matched", waitedSeconds: 0, window: 0, queueSize: 0, game };
    }
  }

  const [current] = await db
    .select()
    .from(matchmakingQueue)
    .where(eq(matchmakingQueue.userId, userId))
    .limit(1);

  if (!current) {
    return { status: "idle", waitedSeconds: 0, window: 0, queueSize: queueRows.length };
  }

  const waited = Math.max(0, Math.round((Date.now() - current.createdAt.getTime()) / 1000));
  const fresh = await db.select().from(matchmakingQueue);

  return {
    status: "searching",
    waitedSeconds: waited,
    window: eloWindow(waited),
    queueSize: fresh.length,
  };
}
