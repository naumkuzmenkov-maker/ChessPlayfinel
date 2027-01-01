import { rankOfLevel } from "@/lib/ranks";

const SHIELD = "polygon(50% 0%, 96% 20%, 96% 62%, 50% 100%, 4% 62%, 4% 20%)";

const SIZES = {
  sm: { box: "h-[34px] w-[34px]", text: "text-[14px]", inset: "1.5px" },
  md: { box: "h-[56px] w-[56px]", text: "text-[23px]", inset: "2px" },
  lg: { box: "h-[112px] w-[112px]", text: "text-[46px]", inset: "3px" },
} as const;

export type RankBadgeSize = keyof typeof SIZES;

type Props = {
  level: number;
  size?: RankBadgeSize;
  /** свечение вокруг бейджа */
  glow?: boolean;
  /** приглушить (например, для прошлого ранга) */
  dim?: boolean;
  className?: string;
};

/** Бейдж ранга в стиле FACEIT: щит с номером уровня и цветом лиги. */
export default function RankBadge({ level, size = "md", glow = false, dim = false, className }: Props) {
  const palette = rankOfLevel(level);
  const dimensions = SIZES[size];

  return (
    <span
      className={`relative inline-grid shrink-0 place-items-center ${dimensions.box} ${className ?? ""}`}
      style={{
        opacity: dim ? 0.55 : 1,
        filter: glow ? `drop-shadow(0 0 12px ${palette.glow})` : undefined,
      }}
      aria-label={palette.label}
      title={`${palette.label} · ${palette.tierTitle}`}
    >
      <span className="absolute inset-0" style={{ clipPath: SHIELD, background: palette.border }} />
      <span
        className="absolute"
        style={{
          inset: dimensions.inset,
          clipPath: SHIELD,
          background: `linear-gradient(160deg, ${palette.from} 0%, ${palette.to} 100%)`,
        }}
      />
      <span
        className={`relative font-extrabold leading-none ${dimensions.text}`}
        style={{
          color: palette.fg,
          textShadow:
            palette.fg === "#ffffff"
              ? "0 1px 2px rgba(0,0,0,0.45)"
              : "0 1px 0 rgba(255,255,255,0.35)",
        }}
      >
        {level}
      </span>
      {level >= 24 && (
        <span
          className="absolute -top-[7px] left-1/2 -translate-x-1/2 text-[11px] leading-none"
          style={{ color: palette.border }}
          aria-hidden="true"
        >
          ★
        </span>
      )}
    </span>
  );
}
