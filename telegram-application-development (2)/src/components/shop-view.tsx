"use client";

import { useState, type ReactNode } from "react";
import { PieceGlyph } from "@/components/pieces";
import { BOARD_SKINS, FREE_SKINS, PIECE_SKINS, type BoardSkin, type PieceSkin } from "@/lib/shop";
import type { ProfileDTO } from "@/lib/types";

type Props = {
  profile: ProfileDTO;
  ownedSkins: string[];
  busy: boolean;
  onBuy: (skinId: string) => void;
  onEquip: (skinId: string) => void;
};

type Tab = "pieces" | "board";

export default function ShopView({ profile, ownedSkins, busy, onBuy, onEquip }: Props) {
  const [tab, setTab] = useState<Tab>("pieces");

  const isOwned = (id: string) => FREE_SKINS.includes(id) || ownedSkins.includes(id);

  return (
    <div className="tg-rise">
      <div
        className="flex items-center justify-between rounded-2xl px-4 py-3"
        style={{
          background:
            "linear-gradient(135deg, color-mix(in srgb, #ffc93c 20%, var(--tg-card)) 0%, var(--tg-card) 70%)",
        }}
      >
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ color: "var(--tg-hint)" }}>
            Кошелёк
          </p>
          <p className="text-[22px] font-semibold leading-tight">
            {profile.coins} <span className="text-[15px] font-normal">🪙</span>
          </p>
        </div>
        <p className="max-w-[52%] text-right text-[11.5px] leading-snug" style={{ color: "var(--tg-hint)" }}>
          Монеты дают за победы. За поражение в рейтинге — налог.
        </p>
      </div>

      <div className="mt-3 flex gap-1 rounded-full p-1" style={{ background: "var(--tg-card)" }}>
        <ShopTab active={tab === "pieces"} onClick={() => setTab("pieces")} label="Фигуры" />
        <ShopTab active={tab === "board"} onClick={() => setTab("board")} label="Доски" />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2.5">
        {tab === "pieces"
          ? PIECE_SKINS.map((skin) => (
              <SkinCard
                key={skin.id}
                id={skin.id}
                name={skin.name}
                price={skin.price}
                owned={isOwned(skin.id)}
                equipped={profile.pieceSkin === skin.id}
                affordable={profile.coins >= skin.price}
                busy={busy}
                preview={<PieceSetPreview skin={skin} />}
                onBuy={() => onBuy(skin.id)}
                onEquip={() => onEquip(skin.id)}
              />
            ))
          : BOARD_SKINS.map((skin) => (
              <SkinCard
                key={skin.id}
                id={skin.id}
                name={skin.name}
                price={skin.price}
                owned={isOwned(skin.id)}
                equipped={profile.boardSkin === skin.id}
                affordable={profile.coins >= skin.price}
                busy={busy}
                preview={<BoardPreview skin={skin} pieceSkin={PIECE_SKINS.find((p) => p.id === profile.pieceSkin) ?? PIECE_SKINS[0]} />}
                onBuy={() => onBuy(skin.id)}
                onEquip={() => onEquip(skin.id)}
              />
            ))}
      </div>

      <p className="mt-4 px-1 text-center text-[11.5px] leading-relaxed" style={{ color: "var(--tg-hint)" }}>
        Скин применяется на вашей доске: соперник видит свою тему, вы — свою.
      </p>
    </div>
  );
}

function ShopTab({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex-1 rounded-full px-3 py-2 text-[13px] font-medium transition"
      style={
        active
          ? { background: "var(--tg-accent)", color: "var(--tg-on-accent)" }
          : { color: "var(--tg-hint)" }
      }
    >
      {label}
    </button>
  );
}

function PieceSetPreview({ skin }: { skin: PieceSkin }) {
  return (
    <div
      className="flex h-[86px] items-center justify-center gap-1 rounded-xl"
      style={{ background: "color-mix(in srgb, var(--tg-text) 8%, transparent)" }}
    >
      {["k", "q", "n"].map((type) => (
        <PieceGlyph key={type} piece={`w${type}`} skin={skin} className="h-11 w-11" />
      ))}
      {["k", "q", "n"].map((type) => (
        <PieceGlyph key={`b${type}`} piece={`b${type}`} skin={skin} className="h-11 w-11" />
      ))}
    </div>
  );
}

function BoardPreview({ skin, pieceSkin }: { skin: BoardSkin; pieceSkin: PieceSkin }) {
  const squares = Array.from({ length: 16 }, (_, index) => {
    const row = Math.floor(index / 4);
    const file = index % 4;
    return (file + row) % 2 === 1;
  });

  return (
    <div
      className="grid h-[86px] grid-cols-4 overflow-hidden rounded-xl p-1"
      style={{ background: skin.frame }}
    >
      {squares.map((isLight, index) => (
        <span
          key={index}
          className="grid place-items-center"
          style={{ background: isLight ? skin.light : skin.dark }}
        >
          {index === 5 && <PieceGlyph piece="wk" skin={pieceSkin} className="h-[17px] w-[17px]" />}
          {index === 10 && <PieceGlyph piece="bq" skin={pieceSkin} className="h-[17px] w-[17px]" />}
        </span>
      ))}
    </div>
  );
}

function SkinCard({
  name,
  price,
  owned,
  equipped,
  affordable,
  busy,
  preview,
  onBuy,
  onEquip,
}: {
  id: string;
  name: string;
  price: number;
  owned: boolean;
  equipped: boolean;
  affordable: boolean;
  busy: boolean;
  preview: ReactNode;
  onBuy: () => void;
  onEquip: () => void;
}) {
  return (
    <div
      className="rounded-2xl p-2.5"
      style={{
        background: "var(--tg-card)",
        boxShadow: equipped ? "0 0 0 1.5px var(--tg-accent)" : "none",
      }}
    >
      {preview}

      <div className="mt-2 flex items-center justify-between gap-1 px-0.5">
        <p className="truncate text-[13px] font-semibold">{name}</p>
        {price > 0 && !owned && (
          <span className="shrink-0 text-[12px] font-semibold" style={{ color: "#ffc93c" }}>
            {price} 🪙
          </span>
        )}
      </div>

      <button
        type="button"
        disabled={busy || equipped || (!owned && !affordable)}
        onClick={owned ? onEquip : onBuy}
        className="mt-2 w-full rounded-xl px-2 py-2 text-[12.5px] font-semibold transition active:scale-95 disabled:opacity-45"
        style={
          equipped
            ? { background: "color-mix(in srgb, var(--tg-success) 18%, transparent)", color: "var(--tg-success)", opacity: 1 }
            : owned
              ? { background: "var(--tg-card-hover)", color: "var(--tg-text)" }
              : { background: "var(--tg-accent)", color: "var(--tg-on-accent)" }
        }
      >
        {equipped ? "Надето" : owned ? "Надеть" : affordable ? "Купить" : "Мало монет"}
      </button>
    </div>
  );
}
