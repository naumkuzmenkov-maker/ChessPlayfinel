import type { ReactNode } from "react";
import type { PieceSkin } from "@/lib/shop";

export type PieceColor = "w" | "b";
export type PieceType = "p" | "n" | "b" | "r" | "q" | "k";

/** Силуэты фигур в системе координат 45×45. */
const SHAPES: Record<PieceType, ReactNode> = {
  p: (
    <>
      <circle cx="22.5" cy="12.6" r="5.3" />
      <path d="M17.6 18.6C17.6 24.2 15.1 28.6 12.4 31.2H32.6C29.9 28.6 27.4 24.2 27.4 18.6Z" />
      <rect x="10.6" y="31" width="23.8" height="4.6" rx="2.3" />
    </>
  ),
  r: (
    <>
      <path d="M12.4 11.4H17.8V14.6H20.4V11.4H24.6V14.6H27.2V11.4H32.6V18H12.4Z" />
      <path d="M14.2 18H30.8L32.2 29.6H12.8Z" />
      <rect x="10.4" y="29.4" width="24.2" height="4.8" rx="2.4" />
    </>
  ),
  n: (
    <>
      <path d="M25.6 9.2C30.2 11.2 33.6 15.6 34.2 21.2C34.6 25 34.6 29.2 34.4 32.8H13.2C13.2 28.6 15.2 25.4 18.6 22.8C20.2 21.6 21.2 19.8 20.4 17.6C19.4 15 17.4 13.4 14.6 12.8C16.2 12.6 18 13 19.6 13.8C19.8 12.4 20.8 10.8 22.4 10.2L24.2 6.6Z" />
      <rect x="11.4" y="32.8" width="23.4" height="4.6" rx="2.3" />
    </>
  ),
  b: (
    <>
      <circle cx="22.5" cy="8" r="2.9" />
      <path d="M22.5 11.8C27.2 15.2 30.4 21 30.6 28.2H14.4C14.6 21 17.8 15.2 22.5 11.8Z" />
      <rect x="13.4" y="28.2" width="18.2" height="3.2" rx="1.6" />
      <rect x="10.8" y="31.4" width="23.4" height="4.4" rx="2.2" />
    </>
  ),
  q: (
    <>
      <circle cx="10.2" cy="13.8" r="2.1" />
      <circle cx="18.6" cy="10.8" r="2.1" />
      <circle cx="26.4" cy="10.8" r="2.1" />
      <circle cx="34.8" cy="13.8" r="2.1" />
      <path d="M10.5 15.5L14 27.5H31L34.5 15.5L29.5 21.5L26.2 12.5L22.5 21L18.8 12.5L15.5 21.5Z" />
      <rect x="12.4" y="27.5" width="20.2" height="3.2" rx="1.6" />
      <rect x="10.2" y="30.7" width="24.6" height="4.6" rx="2.3" />
    </>
  ),
  k: (
    <>
      <rect x="21.3" y="4.6" width="2.4" height="13.4" rx="1.2" />
      <rect x="18.2" y="7.4" width="8.6" height="2.4" rx="1.2" />
      <path d="M12 17C14 24 17.6 27.6 22.5 27.6C27.4 27.6 31 24 33 17Z" />
      <rect x="12.4" y="27.6" width="20.2" height="3.2" rx="1.6" />
      <rect x="10.2" y="30.8" width="24.6" height="4.6" rx="2.3" />
    </>
  ),
};

type Props = {
  /** строка вида "wk", "bq" — цвет + тип фигуры */
  piece: string;
  skin: PieceSkin;
  className?: string;
};

export function PieceGlyph({ piece, skin, className }: Props) {
  const color: PieceColor = piece.startsWith("b") ? "b" : "w";
  const type = piece.slice(1) as PieceType;
  const fill = color === "w" ? skin.light : skin.dark;
  const stroke = color === "w" ? skin.lightEdge : skin.darkEdge;

  return (
    <svg viewBox="0 0 45 45" className={className} aria-hidden="true">
      <g fill={fill} stroke={stroke} strokeWidth="1.15" strokeLinejoin="round" strokeLinecap="round">
        {SHAPES[type] ?? SHAPES.p}
      </g>
      {type === "n" && <circle cx="25.6" cy="13.4" r="1.15" fill={skin.accent} />}
      {type === "b" && (
        <path
          d="M22.5 16.4V21.4"
          stroke={skin.accent}
          strokeWidth="1.7"
          strokeLinecap="round"
          fill="none"
        />
      )}
      {type === "q" && <circle cx="22.5" cy="18.4" r="1.1" fill={skin.accent} opacity="0.85" />}
      {type === "k" && <circle cx="22.5" cy="21.6" r="1.1" fill={skin.accent} opacity="0.85" />}
    </svg>
  );
}
