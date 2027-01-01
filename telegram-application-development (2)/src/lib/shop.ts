export type SkinKind = "pieces" | "board";

export type PieceSkin = {
  id: string;
  kind: "pieces";
  name: string;
  price: number;
  /** цвет белых фигур */
  light: string;
  /** цвет чёрных фигур */
  dark: string;
  /** обводка белых / чёрных */
  lightEdge: string;
  darkEdge: string;
  /** акцентные детали (глаз коня, прорезь слона) */
  accent: string;
};

export type BoardSkin = {
  id: string;
  kind: "board";
  name: string;
  price: number;
  light: string;
  dark: string;
  frame: string;
  /** подсветка последнего хода */
  lastMove: string;
  /** подсветка выбранной клетки */
  select: string;
};

export type Skin = PieceSkin | BoardSkin;

export const PIECE_SKINS: PieceSkin[] = [
  {
    id: "classic",
    kind: "pieces",
    name: "Классика",
    price: 0,
    light: "#f7fafc",
    dark: "#26313f",
    lightEdge: "#5c6b7f",
    darkEdge: "#0b1118",
    accent: "#54a9eb",
  },
  {
    id: "wood",
    kind: "pieces",
    name: "Дерево",
    price: 180,
    light: "#f2ddb6",
    dark: "#6b4423",
    lightEdge: "#8b6234",
    darkEdge: "#3a2412",
    accent: "#c98a3a",
  },
  {
    id: "marble",
    kind: "pieces",
    name: "Мрамор",
    price: 260,
    light: "#ffffff",
    dark: "#40485a",
    lightEdge: "#aeb8c9",
    darkEdge: "#1d2330",
    accent: "#9fb4d6",
  },
  {
    id: "gold",
    kind: "pieces",
    name: "Золото",
    price: 520,
    light: "#ffe9a8",
    dark: "#8a5a12",
    lightEdge: "#b98b1f",
    darkEdge: "#4a2e05",
    accent: "#ffc93c",
  },
  {
    id: "neon",
    kind: "pieces",
    name: "Неон",
    price: 640,
    light: "#b8f7ff",
    dark: "#7c3cff",
    lightEdge: "#22d3ee",
    darkEdge: "#3b1a8a",
    accent: "#ff2fd0",
  },
  {
    id: "emerald",
    kind: "pieces",
    name: "Изумруд",
    price: 420,
    light: "#dcfbe9",
    dark: "#0f5132",
    lightEdge: "#5eb98a",
    darkEdge: "#072a1a",
    accent: "#94ffc4",
  },
];

export const BOARD_SKINS: BoardSkin[] = [
  {
    id: "emerald",
    kind: "board",
    name: "Изумруд",
    price: 0,
    light: "#ebecd0",
    dark: "#739552",
    frame: "#2f3b2a",
    lastMove: "rgba(255, 213, 79, 0.45)",
    select: "rgba(84, 169, 235, 0.55)",
  },
  {
    id: "ocean",
    kind: "board",
    name: "Океан",
    price: 160,
    light: "#e2e8ef",
    dark: "#4a7ba7",
    frame: "#22384d",
    lastMove: "rgba(255, 213, 79, 0.45)",
    select: "rgba(84, 169, 235, 0.55)",
  },
  {
    id: "wood",
    kind: "board",
    name: "Орех",
    price: 200,
    light: "#f0d9b5",
    dark: "#b58863",
    frame: "#4a3524",
    lastMove: "rgba(255, 196, 80, 0.5)",
    select: "rgba(64, 140, 220, 0.55)",
  },
  {
    id: "midnight",
    kind: "board",
    name: "Полночь",
    price: 300,
    light: "#4a5a70",
    dark: "#1c2534",
    frame: "#0d131d",
    lastMove: "rgba(98, 196, 255, 0.5)",
    select: "rgba(140, 120, 255, 0.65)",
  },
  {
    id: "sand",
    kind: "board",
    name: "Песок",
    price: 140,
    light: "#f6efd9",
    dark: "#c8a86b",
    frame: "#6b5636",
    lastMove: "rgba(255, 190, 60, 0.5)",
    select: "rgba(70, 130, 200, 0.5)",
  },
  {
    id: "candy",
    kind: "board",
    name: "Карамель",
    price: 380,
    light: "#ffe6f2",
    dark: "#d16ba5",
    frame: "#6b2f52",
    lastMove: "rgba(255, 255, 140, 0.55)",
    select: "rgba(90, 200, 255, 0.6)",
  },
];

export const ALL_SKINS: Skin[] = [...PIECE_SKINS, ...BOARD_SKINS];

export const DEFAULT_PIECE_SKIN = "classic";
export const DEFAULT_BOARD_SKIN = "emerald";

/** Бесплатные скины есть у всех с самого начала. */
export const FREE_SKINS = ALL_SKINS.filter((skin) => skin.price === 0).map((skin) => skin.id);

export function findSkin(id: string): Skin | undefined {
  return ALL_SKINS.find((skin) => skin.id === id);
}

export function findPieceSkin(id: string): PieceSkin {
  const found = PIECE_SKINS.find((skin) => skin.id === id);
  return found ?? PIECE_SKINS[0];
}

export function findBoardSkin(id: string): BoardSkin {
  const found = BOARD_SKINS.find((skin) => skin.id === id);
  return found ?? BOARD_SKINS[0];
}

export function isPieceSkinId(id: string): boolean {
  return PIECE_SKINS.some((skin) => skin.id === id);
}

export function isBoardSkinId(id: string): boolean {
  return BOARD_SKINS.some((skin) => skin.id === id);
}
