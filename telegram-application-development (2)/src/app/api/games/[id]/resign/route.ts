import { resignGame } from "@/lib/games";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function POST(_request: Request, { params }: Context) {
  const session = await getSessionUser();
  if (!session) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });

  const { id } = await params;
  const gameId = Number(id);
  if (!Number.isInteger(gameId)) {
    return Response.json({ ok: false, error: "bad_id" }, { status: 400 });
  }

  const result = await resignGame(gameId, session.user.id);
  if (!result.ok) {
    return Response.json({ ok: false, error: result.error }, { status: result.status });
  }
  return Response.json({ ok: true, game: result.game });
}
