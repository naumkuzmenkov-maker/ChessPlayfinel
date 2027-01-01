import { db } from "@/db";
import { userSkins, users } from "@/db/schema";
import { getSessionUser } from "@/lib/session";
import { findSkin, FREE_SKINS } from "@/lib/shop";
import { listOwnedSkins, toProfileDTO } from "@/lib/users";
import { and, eq, sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

/** POST /api/shop/buy — купить скин за монеты. */
export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "bad_json" }, { status: 400 });
  }

  const skinId = (body as { skinId?: unknown }).skinId;
  if (typeof skinId !== "string") {
    return Response.json({ ok: false, error: "bad_skin" }, { status: 400 });
  }

  const skin = findSkin(skinId);
  if (!skin) return Response.json({ ok: false, error: "unknown_skin" }, { status: 404 });
  if (FREE_SKINS.includes(skinId)) {
    return Response.json({ ok: false, error: "already_owned" }, { status: 409 });
  }

  const userId = session.user.id;

  const result = await db.transaction(async (tx) => {
    const owned = await tx
      .select({ id: userSkins.id })
      .from(userSkins)
      .where(and(eq(userSkins.userId, userId), eq(userSkins.skinId, skinId)))
      .limit(1);
    if (owned.length > 0) return { ok: false as const, error: "already_owned", status: 409 };

    const charged = await tx
      .update(users)
      .set({ coins: sql`${users.coins} - ${skin.price}` })
      .where(and(eq(users.id, userId), sql`${users.coins} >= ${skin.price}`))
      .returning();

    if (charged.length === 0) return { ok: false as const, error: "not_enough_coins", status: 400 };

    await tx.insert(userSkins).values({ userId, skinId });

    const kind = skin.kind;
    const [updated] = await tx
      .update(users)
      .set(kind === "pieces" ? { pieceSkin: skinId } : { boardSkin: skinId })
      .where(eq(users.id, userId))
      .returning();

    return { ok: true as const, user: updated };
  });

  if (!result.ok) {
    const message =
      result.error === "not_enough_coins" ? "Не хватает монет для покупки." : "Этот скин уже куплен.";
    return Response.json({ ok: false, error: result.error, message }, { status: result.status });
  }

  return Response.json({
    ok: true,
    profile: toProfileDTO(result.user),
    ownedSkins: await listOwnedSkins(userId),
  });
}
