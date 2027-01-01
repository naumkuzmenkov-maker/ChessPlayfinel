/**
 * Ранги по ELO в стиле FACEIT: 24 уровня.
 *
 * Цветовые группы:
 *  1–4   — белый
 *  5–9   — светло-зелёный
 *  10–14 — зелёный, переходящий в оранжевый
 *  15–19 — красный
 *  20–23 — неоновый тёмно-зелёный
 *  24    — золотой
 *
 * Модуль изоморфный: используется и на сервере (профиль, бот), и в браузере.
 */

export const RANK_COUNT = 24;

/**
 * Минимальный ELO для каждого уровня (индекс 0 → уровень 1).
 * Стартовый ELO равен нижней границе 1-го уровня, поэтому ниже 1-го ранга
 * рейтинг уйти не может: потери обрезаются на ELO_FLOOR.
 */
export const RANK_THRESHOLDS: readonly number[] = [
  0, 40, 80, 130, 180, 240,
  300, 370, 440, 520, 600,
  690, 780, 880, 980, 1090,
  1200, 1320, 1440, 1570, 1700,
  1840, 1980, 2130,
];

/** Минимально возможный ELO — нижняя граница 1-го уровня. */
export const ELO_FLOOR = RANK_THRESHOLDS[0];

export type RankTierKey = "white" | "lime" | "limeOrange" | "red" | "neon" | "gold";

export type RankTier = {
  key: RankTierKey;
  title: string;
  /** короткое описание цвета — для легенды */
  hint: string;
  from: number;
  to: number;
  colorA: string;
  colorB: string;
  border: string;
  fg: string;
  glow: string;
};

export const RANK_TIERS: RankTier[] = [
  {
    key: "white",
    title: "Белая лига",
    hint: "белый",
    from: 1,
    to: 4,
    colorA: "#ffffff",
    colorB: "#c3cedd",
    border: "#ffffff",
    fg: "#0f1b2a",
    glow: "rgba(255,255,255,0.5)",
  },
  {
    key: "lime",
    title: "Светло-зелёная лига",
    hint: "светло-зелёный",
    from: 5,
    to: 9,
    colorA: "#e2ffdd",
    colorB: "#5ed97a",
    border: "#a9f0b4",
    fg: "#06301a",
    glow: "rgba(116,224,138,0.55)",
  },
  {
    key: "limeOrange",
    title: "Зелёно-оранжевая лига",
    hint: "зелёный → оранжевый",
    from: 10,
    to: 14,
    colorA: "#3ddc84",
    colorB: "#ff9f43",
    border: "#ffd9a8",
    fg: "#08130c",
    glow: "rgba(255,159,67,0.55)",
  },
  {
    key: "red",
    title: "Красная лига",
    hint: "красный",
    from: 15,
    to: 19,
    colorA: "#ff7a6b",
    colorB: "#7e0a16",
    border: "#ffb3a8",
    fg: "#ffffff",
    glow: "rgba(255,77,77,0.6)",
  },
  {
    key: "neon",
    title: "Неоновая лига",
    hint: "неоновый тёмно-зелёный",
    from: 20,
    to: 23,
    colorA: "#0f4a33",
    colorB: "#03150e",
    border: "#00ffa3",
    fg: "#3dffb0",
    glow: "rgba(0,255,163,0.8)",
  },
  {
    key: "gold",
    title: "Золотая лига",
    hint: "золотой",
    from: 24,
    to: 24,
    colorA: "#ffe06a",
    colorB: "#d99b0c",
    border: "#fff6c2",
    fg: "#3a2600",
    glow: "rgba(255,200,60,0.85)",
  },
];

function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((char) => char + char)
          .join("")
      : clean;
  const int = Number.parseInt(full, 16);
  return [(int >> 16) & 255, (int >> 8) & 255, int & 255];
}

export function mixHex(a: string, b: string, t: number): string {
  const k = clamp01(t);
  const [r1, g1, b1] = hexToRgb(a);
  const [r2, g2, b2] = hexToRgb(b);
  const r = Math.round(r1 + (r2 - r1) * k);
  const g = Math.round(g1 + (g2 - g1) * k);
  const bl = Math.round(b1 + (b2 - b1) * k);
  return `#${[r, g, bl].map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}

export type RankInfo = {
  level: number;
  label: string;
  tier: RankTier;
  tierTitle: string;
  /** цвет градиента бейджа (начало / конец) */
  from: string;
  to: string;
  border: string;
  fg: string;
  glow: string;
  floorElo: number;
  nextLevel: number | null;
  nextElo: number | null;
  eloToNext: number | null;
  /** прогресс до следующего уровня, 0..1 */
  progress: number;
};

export function rankLevel(elo: number): number {
  const safe = Number.isFinite(elo) ? elo : 0;
  for (let index = RANK_THRESHOLDS.length - 1; index >= 0; index -= 1) {
    if (safe >= RANK_THRESHOLDS[index]) return index + 1;
  }
  return 1;
}

export function rankOf(elo: number): RankInfo {
  const safe = Number.isFinite(elo) ? elo : 0;
  const level = rankLevel(safe);
  const tier = RANK_TIERS.find((item) => level >= item.from && level <= item.to) ?? RANK_TIERS[0];

  const span = tier.to - tier.from;
  const t = span <= 0 ? 0.5 : (level - tier.from) / span;

  const floorElo = RANK_THRESHOLDS[level - 1];
  const nextElo = level < RANK_COUNT ? RANK_THRESHOLDS[level] : null;
  const progress = nextElo === null ? 1 : clamp01((safe - floorElo) / Math.max(1, nextElo - floorElo));

  return {
    level,
    label: `Уровень ${level}`,
    tier,
    tierTitle: tier.title,
    from: mixHex(tier.colorA, tier.colorB, t),
    to: mixHex(tier.colorA, tier.colorB, Math.min(1, t + 0.4)),
    border: tier.border,
    fg: tier.fg,
    glow: tier.glow,
    floorElo,
    nextLevel: nextElo === null ? null : level + 1,
    nextElo,
    eloToNext: nextElo === null ? null : Math.max(0, nextElo - safe),
    progress,
  };
}

/** Минимальный ELO для указанного уровня (1..24). */
export function eloForRank(level: number): number {
  const index = Math.min(RANK_COUNT, Math.max(1, Math.round(level))) - 1;
  return RANK_THRESHOLDS[index];
}

/** Палитра и подписи для уровня без привязки к конкретному ELO. */
export function rankOfLevel(level: number): RankInfo {
  const clamped = Math.min(RANK_COUNT, Math.max(1, Math.round(level)));
  return rankOf(eloForRank(clamped));
}
