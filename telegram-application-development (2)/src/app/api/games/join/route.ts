import { getGameDTO, joinGameByCode } from "@/lib/games";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

/** POST /api/games/join — войти в дружескую партию по коду приглашения. */
export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ ok: false, error: "bad_json" }, { status: 400 });
  }

  const raw = body as { code?: unknown };
  const code = typeof raw.code === "string" ? raw.code.trim() : "";
  if (code.length < 4) {
    return Response.json({ ok: false, error: "bad_code" }, { status: 400 });
  }

  const result = await joinGameByCode(code, session.user.id);
  if (!result.ok) {
    const status = result.error === "not_found" ? 404 : 409;
    const message =
      result.error === "not_found"
        ? "Партия с таким кодом не найдена."
        : "В этой партии уже есть два игрока.";
    return Response.json({ ok: false, error: result.error, message }, { status });
  }

  const game = await getGameDTO(result.gameId, session.user.id);
  return Response.json({ ok: true, game });
}
