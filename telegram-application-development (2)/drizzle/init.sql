-- Шахматы онлайн: создание всех таблиц (точная копия схемы из src/db/schema.ts).
-- Скрипт можно запускать повторно — существующие данные не пострадают.
--
-- Как применить БЕЗ терминала:
--   Neon → ваш проект → SQL Editor → вставить этот файл целиком → Run.
-- Как применить из терминала:
--   psql "$DATABASE_URL" -f drizzle/init.sql
--   либо:  npx drizzle-kit push --config drizzle.config.deploy.ts

CREATE TABLE IF NOT EXISTS users (
  id serial CONSTRAINT users_pkey PRIMARY KEY,
  telegram_id bigint CONSTRAINT users_telegram_id_unique UNIQUE,
  first_name text NOT NULL DEFAULT 'Гость',
  last_name text,
  username text,
  photo_url text,
  language_code text,
  is_premium boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  elo integer NOT NULL DEFAULT 0,
  coins integer NOT NULL DEFAULT 300,
  wins integer NOT NULL DEFAULT 0,
  losses integer NOT NULL DEFAULT 0,
  draws integer NOT NULL DEFAULT 0,
  rated_games integer NOT NULL DEFAULT 0,
  piece_skin text NOT NULL DEFAULT 'classic',
  board_skin text NOT NULL DEFAULT 'emerald'
);

CREATE TABLE IF NOT EXISTS sessions (
  token text CONSTRAINT sessions_pkey PRIMARY KEY,
  user_id integer NOT NULL CONSTRAINT sessions_user_id_users_id_fk REFERENCES users(id) ON DELETE CASCADE,
  mode text NOT NULL DEFAULT 'guest',
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL
);

CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions (user_id);

CREATE TABLE IF NOT EXISTS games (
  id serial CONSTRAINT games_pkey PRIMARY KEY,
  code text NOT NULL CONSTRAINT games_code_unique UNIQUE,
  mode text NOT NULL DEFAULT 'friendly',
  status text NOT NULL DEFAULT 'waiting',
  white_user_id integer CONSTRAINT games_white_user_id_users_id_fk REFERENCES users(id) ON DELETE SET NULL,
  black_user_id integer CONSTRAINT games_black_user_id_users_id_fk REFERENCES users(id) ON DELETE SET NULL,
  fen text NOT NULL,
  turn text NOT NULL DEFAULT 'w',
  moves jsonb NOT NULL DEFAULT '[]'::jsonb,
  result text,
  result_reason text,
  version integer NOT NULL DEFAULT 0,
  white_elo_before integer,
  black_elo_before integer,
  white_elo_delta integer,
  black_elo_delta integer,
  white_coin_delta integer,
  black_coin_delta integer,
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  finished_at timestamptz,
  last_move_at timestamptz
);

CREATE INDEX IF NOT EXISTS games_white_user_idx ON games (white_user_id);
CREATE INDEX IF NOT EXISTS games_black_user_idx ON games (black_user_id);
CREATE INDEX IF NOT EXISTS games_status_idx ON games (status);

CREATE TABLE IF NOT EXISTS matchmaking_queue (
  user_id integer CONSTRAINT matchmaking_queue_pkey PRIMARY KEY
    CONSTRAINT matchmaking_queue_user_id_users_id_fk REFERENCES users(id) ON DELETE CASCADE,
  elo integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_skins (
  id serial CONSTRAINT user_skins_pkey PRIMARY KEY,
  user_id integer NOT NULL CONSTRAINT user_skins_user_id_users_id_fk REFERENCES users(id) ON DELETE CASCADE,
  skin_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS user_skins_user_skin_idx ON user_skins (user_id, skin_id);

CREATE TABLE IF NOT EXISTS telegram_config (
  id integer CONSTRAINT telegram_config_pkey PRIMARY KEY DEFAULT 1,
  bot_token text NOT NULL,
  bot_username text,
  bot_name text,
  app_url text,
  webhook_secret text,
  mode text NOT NULL DEFAULT 'webhook',
  updated_at timestamptz NOT NULL DEFAULT now()
);
