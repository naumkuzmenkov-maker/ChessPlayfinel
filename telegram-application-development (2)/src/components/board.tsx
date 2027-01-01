"use client";

import { Chess } from "chess.js";
import { useEffect, useMemo, useState } from "react";
import { PieceGlyph } from "@/components/pieces";
import { findBoardSkin, findPieceSkin } from "@/lib/shop";
import type { Side } from "@/lib/types";

type Props = {
  fen: string;
  orientation: Side;
  myColor: Side | null;
  interactive: boolean;
  lastMove: { from: string; to: string } | null;
  pieceSkinId: string;
  boardSkinId: string;
  onMove: (from: string, to: string, promotion?: string) => void;
};

const FILES = "abcdefgh";
const PROMOTION_PIECES = ["q", "r", "b", "n"] as const;

export default function Board({
  fen,
  orientation,
  myColor,
  interactive,
  lastMove,
  pieceSkinId,
  boardSkinId,
  onMove,
}: Props) {
  const chess = useMemo(() => new Chess(fen), [fen]);
  const pieceSkin = findPieceSkin(pieceSkinId);
  const boardSkin = findBoardSkin(boardSkinId);

  const [selected, setSelected] = useState<string | null>(null);
  const [promotion, setPromotion] = useState<{ from: string; to: string } | null>(null);

  useEffect(() => {
    setSelected(null);
    setPromotion(null);
  }, [fen]);

  const cells = useMemo(() => {
    const raw = chess.board();
    const rows = raw.map((row, rowIndex) =>
      row.map((cell, fileIndex) => ({
        square: cell ? (cell.square as string) : `${FILES[fileIndex]}${8 - rowIndex}`,
        piece: cell ? `${cell.color}${cell.type}` : null,
        isLight: (fileIndex + (7 - rowIndex)) % 2 === 1,
      })),
    );

    const oriented =
      orientation === "w"
        ? rows
        : rows
            .slice()
            .reverse()
            .map((row) => row.slice().reverse());

    return oriented.flat();
  }, [chess, orientation]);

  const turn = chess.turn();
  const canMove = interactive && myColor !== null && turn === myColor && !promotion;

  const targets = useMemo(() => {
    const map = new Map<string, { capture: boolean; promotion: boolean }>();
    if (!selected) return map;
    try {
      const moves = chess.moves({ square: selected as never, verbose: true });
      for (const move of moves) {
        map.set(move.to as string, {
          capture: Boolean(move.captured),
          promotion: Boolean(move.promotion),
        });
      }
    } catch {
      // некорректная клетка — просто нет подсказок
    }
    return map;
  }, [chess, selected]);

  const checkSquare = useMemo(() => {
    if (!chess.isCheck()) return null;
    const side = chess.turn();
    for (const row of chess.board()) {
      for (const cell of row) {
        if (cell && cell.type === "k" && cell.color === side) return cell.square as string;
      }
    }
    return null;
  }, [chess]);

  function handleClick(square: string) {
    if (!canMove) return;

    if (selected && selected !== square) {
      const target = targets.get(square);
      if (target) {
        if (target.promotion) {
          setPromotion({ from: selected, to: square });
          return;
        }
        onMove(selected, square);
        setSelected(null);
        return;
      }
    }

    const piece = chess.get(square as never);
    if (piece && piece.color === myColor) {
      setSelected(square);
    } else {
      setSelected(null);
    }
  }

  return (
    <div
      className="relative w-full select-none rounded-2xl p-[6px]"
      style={{ background: boardSkin.frame, touchAction: "manipulation" }}
    >
      <div className="grid aspect-square w-full grid-cols-8 overflow-hidden rounded-[12px]">
        {cells.map((cell, index) => {
          const isSelected = selected === cell.square;
          const isTarget = targets.has(cell.square);
          const target = targets.get(cell.square);
          const isLast = lastMove?.from === cell.square || lastMove?.to === cell.square;
          const isCheck = checkSquare === cell.square;
          const showFile = index >= 56;
          const showRank = index % 8 === 0;

          return (
            <button
              key={cell.square}
              type="button"
              onClick={() => handleClick(cell.square)}
              aria-label={cell.piece ? `${cell.square}: ${cell.piece}` : cell.square}
              className="relative grid place-items-center"
              style={{
                background: cell.isLight ? boardSkin.light : boardSkin.dark,
                cursor: canMove ? "pointer" : "default",
              }}
            >
              {isLast && (
                <span
                  className="pointer-events-none absolute inset-0"
                  style={{ background: boardSkin.lastMove }}
                />
              )}
              {isSelected && (
                <span
                  className="pointer-events-none absolute inset-0"
                  style={{ background: boardSkin.select }}
                />
              )}
              {isCheck && (
                <span
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      "radial-gradient(circle, rgba(255,60,60,0.85) 0%, rgba(255,60,60,0.35) 55%, transparent 75%)",
                  }}
                />
              )}

              {cell.piece && (
                <PieceGlyph
                  piece={cell.piece}
                  skin={pieceSkin}
                  className="pointer-events-none relative h-full w-full p-[6%]"
                />
              )}

              {isTarget && target && (
                <span className="pointer-events-none absolute inset-0 grid place-items-center">
                  {target.capture ? (
                    <span
                      className="h-[78%] w-[78%] rounded-full"
                      style={{ border: "4px solid rgba(0,0,0,0.28)" }}
                    />
                  ) : (
                    <span
                      className="h-[26%] w-[26%] rounded-full"
                      style={{ background: "rgba(0,0,0,0.26)" }}
                    />
                  )}
                </span>
              )}

              {showRank && (
                <span
                  className="pointer-events-none absolute left-[3px] top-[2px] text-[9px] font-semibold leading-none opacity-45"
                  style={{ color: cell.isLight ? boardSkin.dark : boardSkin.light }}
                >
                  {cell.square[1]}
                </span>
              )}
              {showFile && (
                <span
                  className="pointer-events-none absolute bottom-[2px] right-[3px] text-[9px] font-semibold leading-none opacity-45"
                  style={{ color: cell.isLight ? boardSkin.dark : boardSkin.light }}
                >
                  {cell.square[0]}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {promotion && (
        <div className="absolute inset-0 grid place-items-center rounded-2xl bg-black/65 p-4 backdrop-blur-sm">
          <div
            className="w-full max-w-[260px] rounded-2xl p-3"
            style={{ background: "var(--tg-card)" }}
          >
            <p className="mb-2 text-center text-[13px] font-semibold">Выберите фигуру</p>
            <div className="grid grid-cols-4 gap-2">
              {PROMOTION_PIECES.map((type) => (
                <button
                  key={type}
                  type="button"
                  onClick={() => {
                    const choice = promotion;
                    setPromotion(null);
                    setSelected(null);
                    onMove(choice.from, choice.to, type);
                  }}
                  className="grid aspect-square place-items-center rounded-xl p-1 transition active:scale-95"
                  style={{ background: "var(--tg-card-hover)" }}
                  aria-label={`Превратить в ${type}`}
                >
                  <PieceGlyph piece={`${myColor ?? "w"}${type}`} skin={pieceSkin} className="h-full w-full" />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
