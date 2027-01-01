import { submitMove } from "@/lib/games";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context) {
  const session = await getSessionUser();
  if (!session) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });

  const { id } = await params;
  const gameId = Number(id);
  if (!Number.isInteger(gameId)) {
    return Response.json({ ok: false, error: "bad_id" }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "bad_json" }, { status: 400 });
  }

  const raw = body as { from?: unknown; to?: unknown; promotion?: unknown };
  if (typeof raw.from !== "string" || typeof raw.to !== "string") {
    return Response.json({ ok: false, error: "bad_move" }, { status: 400 });
  }

  const result = await submitMove(gameId, session.user.id, {
    from: raw.from,
    to: raw.to,
    promotion: typeof raw.promotion === "string" ? raw.promotion : undefined,
  });

  if (!result.ok) {
    return Response.json({ ok: false, error: result.error }, { status: result.status });
  }
  return Response.json({ ok: true, game: result.game });
}
