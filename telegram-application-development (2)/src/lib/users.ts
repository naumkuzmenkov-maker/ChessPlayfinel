import { db } from "@/db";
import { userSkins, users, type UserRow } from "@/db/schema";
import { eq } from "drizzle-orm";
import { FREE_SKINS } from "./shop";
import type { TelegramUserPayload } from "./telegram";
import type { ProfileDTO } from "./types";

export function toProfileDTO(row: UserRow): ProfileDTO {
  return {
    id: row.id,
    telegramId: row.telegramId ?? null,
    firstName: row.firstName,
    lastName: row.lastName ?? null,
    username: row.username ?? null,
    photoUrl: row.photoUrl ?? null,
    isPremium: row.isPremium,
    elo: row.elo,
    coins: row.coins,
    wins: row.wins,
    losses: row.losses,
    draws: row.draws,
    ratedGames: row.ratedGames,
    pieceSkin: row.pieceSkin,
    boardSkin: row.boardSkin,
  };
}

export async function findUserById(id: number): Promise<UserRow | null> {
  const rows = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function findUsersByIds(ids: number[]): Promise<Map<number, UserRow>> {
  const unique = [...new Set(ids.filter((id) => Number.isFinite(id)))];
  const map = new Map<number, UserRow>();
  if (unique.length === 0) return map;

  for (const id of unique) {
    const row = await findUserById(id);
    if (row) map.set(id, row);
  }
  return map;
}

export async function findUserByTelegramId(telegramId: number): Promise<UserRow | null> {
  const rows = await db.select().from(users).where(eq(users.telegramId, telegramId)).limit(1);
  return rows[0] ?? null;
}

export async function upsertTelegramUser(payload: TelegramUserPayload): Promise<UserRow> {
  const values = {
    telegramId: payload.id,
    firstName: payload.first_name?.trim() || "Игрок",
    lastName: payload.last_name ?? null,
    username: payload.username ?? null,
    photoUrl: payload.photo_url ?? null,
    languageCode: payload.language_code ?? null,
    isPremium: Boolean(payload.is_premium),
    lastSeenAt: new Date(),
  };

  const existing = await findUserByTelegramId(payload.id);
  if (existing) {
    const [updated] = await db.update(users).set(values).where(eq(users.id, existing.id)).returning();
    return updated;
  }

  const [created] = await db.insert(users).values(values).returning();
  return created;
}

export async function createGuestUser(): Promise<UserRow> {
  const [created] = await db.insert(users).values({ firstName: "Гость" }).returning();
  return created;
}

/** Бесплатные скины доступны всем, купленные лежат в user_skins. */
export async function listOwnedSkins(userId: number): Promise<string[]> {
  const rows = await db
    .select({ skinId: userSkins.skinId })
    .from(userSkins)
    .where(eq(userSkins.userId, userId));
  return [...new Set([...FREE_SKINS, ...rows.map((row) => row.skinId)])];
}
