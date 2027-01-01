"use client";

import { useEffect, type CSSProperties } from "react";
import RankBadge from "@/components/rank-badge";
import { rankOf, rankOfLevel } from "@/lib/ranks";

type Props = {
  fromLevel: number;
  toLevel: number;
  elo: number;
  prevElo: number;
  onClose: () => void;
};

/** Праздничный оверлей повышения ранга: лучи, конфетти, «выстрел» бейджа. */
export default function RankUpOverlay({ fromLevel, toLevel, elo, prevElo, onClose }: Props) {
  const rank = rankOf(elo);
  const previous = rankOfLevel(fromLevel);

  useEffect(() => {
    const timer = setTimeout(onClose, 8000);
    return () => clearTimeout(timer);
  }, [onClose]);

  const colors = [rank.border, rank.from, rank.to, "#ffffff"];

  const pieces = Array.from({ length: 22 }, (_, index) => {
    const a = (index * 7919) % 100;
    const b = (index * 104729) % 100;
    return {
      left: `${3 + a * 0.94}%`,
      delay: `${(b / 100) * 0.6}s`,
      duration: `${1.7 + (a / 100) * 1.2}s`,
      dx: `${Math.round((b - 50) * 1.6)}px`,
      rot: `${(index % 2 === 0 ? 1 : -1) * (180 + b * 4)}deg`,
      size: 5 + (b % 5),
      color: colors[index % colors.length],
      round: index % 3 === 0,
    };
  });

  return (
    <div
      role="dialog"
      aria-label={`Повышение ранга: ${rank.label}`}
      onClick={onClose}
      className="rank-overlay absolute inset-0 z-50 flex flex-col items-center justify-center overflow-hidden px-6 text-center"
      style={{ background: "rgba(5,9,14,0.88)", backdropFilter: "blur(6px)" }}
    >
      {/* вращающиеся лучи */}
      <span
        className="rank-rays pointer-events-none absolute left-1/2 top-1/2 h-[620px] w-[620px] -translate-x-1/2 -translate-y-1/2 rounded-full opacity-70"
        style={{
          background: `conic-gradient(from 0deg, transparent 0 9deg, ${rank.glow} 9deg 14deg, transparent 14deg 27deg)`,
        }}
        aria-hidden="true"
      />
      {/* мягкое свечение */}
      <span
        className="pointer-events-none absolute left-1/2 top-1/2 h-[440px] w-[440px] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{ background: `radial-gradient(circle, ${rank.glow} 0%, transparent 62%)` }}
        aria-hidden="true"
      />

      {/* конфетти */}
      {pieces.map((piece, index) => (
        <span
          key={index}
          className="rank-confetti-piece pointer-events-none absolute"
          style={
            {
              left: piece.left,
              width: piece.size,
              height: piece.round ? piece.size : piece.size * 2.1,
              borderRadius: piece.round ? "999px" : "2px",
              background: piece.color,
              "--dx": piece.dx,
              "--rot": piece.rot,
              "--dur": piece.duration,
              "--delay": piece.delay,
            } as CSSProperties
          }
          aria-hidden="true"
        />
      ))}

      <div className="relative flex w-full max-w-[320px] flex-col items-center">
        <p
          className="rank-rise text-[11.5px] font-semibold uppercase tracking-[0.22em]"
          style={{ color: rank.border }}
        >
          Повышение ранга
        </p>

        <div className="mt-4 flex items-end justify-center gap-4">
          <span className="translate-y-[-8px]">
            <RankBadge level={previous.level} size="sm" dim />
          </span>
          <span
            className="rank-glow rank-pop"
            style={{ "--rank-glow": rank.glow } as CSSProperties}
          >
            <RankBadge level={toLevel} size="lg" />
          </span>
        </div>

        <p className="rank-rise mt-5 text-[24px] font-bold leading-none text-white">{rank.label}</p>
        <p className="rank-rise mt-1.5 text-[13.5px] font-medium" style={{ color: rank.border }}>
          {rank.tierTitle}
        </p>
        <p className="rank-rise mt-2 text-[12.5px]" style={{ color: "var(--tg-hint)" }}>
          ELO {prevElo} → {elo} · +{elo - prevElo}
        </p>

        {rank.nextLevel && rank.nextElo !== null && (
          <p className="rank-rise mt-1 text-[12px]" style={{ color: "var(--tg-hint)" }}>
            До уровня {rank.nextLevel} осталось {rank.eloToNext} ELO
          </p>
        )}

        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            onClose();
          }}
          className="rank-rise mt-6 rounded-xl px-6 py-2.5 text-[13.5px] font-semibold text-white transition active:scale-95"
          style={{
            background: `linear-gradient(135deg, ${rank.from}, ${rank.to})`,
            color: rank.fg,
          }}
        >
          Продолжить
        </button>
      </div>
    </div>
  );
}
