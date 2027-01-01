import { db } from "@/db";
import { users } from "@/db/schema";
import { getSessionUser } from "@/lib/session";
import { findSkin, FREE_SKINS } from "@/lib/shop";
import { listOwnedSkins, toProfileDTO } from "@/lib/users";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

/** POST /api/skins/equip — надеть купленный (или бесплатный) скин. */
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

  const userId = session.user.id;
  const owned = await listOwnedSkins(userId);
  if (!FREE_SKINS.includes(skinId) && !owned.includes(skinId)) {
    return Response.json({ ok: false, error: "not_owned", message: "Скин ещё не куплен." }, { status: 403 });
  }

  const [updated] = await db
    .update(users)
    .set(skin.kind === "pieces" ? { pieceSkin: skinId } : { boardSkin: skinId })
    .where(eq(users.id, userId))
    .returning();

  return Response.json({ ok: true, profile: toProfileDTO(updated), ownedSkins: owned });
}
