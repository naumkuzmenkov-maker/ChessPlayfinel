import {
  bigint,
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/**
 * Пользователи. telegramId заполнен, если вход произошёл через Telegram initData.
 * Гости (демо-режим в браузере) живут с telegramId = null.
 */
export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  telegramId: bigint("telegram_id", { mode: "number" }).unique(),
  firstName: text("first_name").notNull().default("Гость"),
  lastName: text("last_name"),
  username: text("username"),
  photoUrl: text("photo_url"),
  languageCode: text("language_code"),
  isPremium: boolean("is_premium").notNull().default(false),

  // прогресс и экономика
  elo: integer("elo").notNull().default(0),
  coins: integer("coins").notNull().default(300),
  wins: integer("wins").notNull().default(0),
  losses: integer("losses").notNull().default(0),
  draws: integer("draws").notNull().default(0),
  ratedGames: integer("rated_games").notNull().default(0),
  pieceSkin: text("piece_skin").notNull().default("classic"),
  boardSkin: text("board_skin").notNull().default("emerald"),

  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Серверные сессии: токен в httpOnly cookie. */
export const sessions = pgTable(
  "sessions",
  {
    token: text("token").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    mode: text("mode").notNull().default("guest"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("sessions_user_id_idx").on(table.userId)],
);

export type StoredMove = {
  from: string;
  to: string;
  san: string;
  color: "w" | "b";
  promotion?: string;
};

/** Шахматная партия: положение хранится в FEN, история — списком ходов. */
export const games = pgTable(
  "games",
  {
    id: serial("id").primaryKey(),
    code: text("code").notNull().unique(),
    mode: text("mode").notNull().default("friendly"),
    status: text("status").notNull().default("waiting"),
    whiteUserId: integer("white_user_id").references(() => users.id, { onDelete: "set null" }),
    blackUserId: integer("black_user_id").references(() => users.id, { onDelete: "set null" }),
    fen: text("fen").notNull(),
    turn: text("turn").notNull().default("w"),
    moves: jsonb("moves").$type<StoredMove[]>().notNull().default([]),
    result: text("result"),
    resultReason: text("result_reason"),
    version: integer("version").notNull().default(0),

    // расчёт по партии (рейтинг + монеты)
    whiteEloBefore: integer("white_elo_before"),
    blackEloBefore: integer("black_elo_before"),
    whiteEloDelta: integer("white_elo_delta"),
    blackEloDelta: integer("black_elo_delta"),
    whiteCoinDelta: integer("white_coin_delta"),
    blackCoinDelta: integer("black_coin_delta"),

    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    startedAt: timestamp("started_at", { withTimezone: true }),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    lastMoveAt: timestamp("last_move_at", { withTimezone: true }),
  },
  (table) => [
    index("games_white_user_idx").on(table.whiteUserId),
    index("games_black_user_idx").on(table.blackUserId),
    index("games_status_idx").on(table.status),
  ],
);

/** Очередь рейтингового подбора: одна строка на игрока. */
export const matchmakingQueue = pgTable("matchmaking_queue", {
  userId: integer("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  elo: integer("elo").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Купленные скины. */
export const userSkins = pgTable(
  "user_skins",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    skinId: text("skin_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("user_skins_user_skin_idx").on(table.userId, table.skinId)],
);

/**
 * Настройки Telegram-бота, введённые через интерфейс приложения.
 * Строка всегда одна (id = 1). Токен на клиент не отдаётся.
 */
export const telegramConfig = pgTable("telegram_config", {
  id: integer("id").primaryKey().default(1),
  botToken: text("bot_token").notNull(),
  botUsername: text("bot_username"),
  botName: text("bot_name"),
  appUrl: text("app_url"),
  webhookSecret: text("webhook_secret"),
  mode: text("mode").notNull().default("webhook"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type TelegramConfigRow = typeof telegramConfig.$inferSelect;
export type UserRow = typeof users.$inferSelect;
export type GameRow = typeof games.$inferSelect;
export type SessionRow = typeof sessions.$inferSelect;
