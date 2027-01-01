import { cancelWaitingGame, getGameDTO } from "@/lib/games";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const session = await getSessionUser();
  if (!session) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });

  const { id } = await params;
  const gameId = Number(id);
  if (!Number.isInteger(gameId)) {
    return Response.json({ ok: false, error: "bad_id" }, { status: 400 });
  }

  const game = await getGameDTO(gameId, session.user.id);
  if (!game) return Response.json({ ok: false, error: "not_found" }, { status: 404 });
  if (!game.myColor) return Response.json({ ok: false, error: "not_a_player" }, { status: 403 });

  return Response.json({ ok: true, game });
}

/** DELETE — отменить ещё не начатую партию (ожидание соперника). */
export async function DELETE(_request: Request, { params }: Context) {
  const session = await getSessionUser();
  if (!session) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });

  const { id } = await params;
  const gameId = Number(id);
  if (!Number.isInteger(gameId)) {
    return Response.json({ ok: false, error: "bad_id" }, { status: 400 });
  }

  const removed = await cancelWaitingGame(gameId, session.user.id);
  if (!removed) {
    return Response.json({ ok: false, error: "cannot_cancel" }, { status: 409 });
  }
  return Response.json({ ok: true });
}
