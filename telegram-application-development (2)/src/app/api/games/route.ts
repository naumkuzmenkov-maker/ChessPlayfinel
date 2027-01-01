import { createFriendlyGame } from "@/lib/games";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

/** POST /api/games — создать дружескую партию и получить код-приглашение. */
export async function POST() {
  const session = await getSessionUser();
  if (!session) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });

  try {
    const game = await createFriendlyGame(session.user.id);
    return Response.json({ ok: true, game }, { status: 201 });
  } catch {
    return Response.json({ ok: false, error: "create_failed" }, { status: 500 });
  }
}
