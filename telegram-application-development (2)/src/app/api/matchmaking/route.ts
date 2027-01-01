import { joinQueueAndPair, leaveQueue, matchmakingStatus } from "@/lib/games";
import { getSessionUser } from "@/lib/session";

export const dynamic = "force-dynamic";

/** POST — встать в очередь рейтингового подбора. */
export async function POST() {
  const session = await getSessionUser();
  if (!session) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });

  try {
    const pair = await joinQueueAndPair(session.user.id);
    if (pair.matched && pair.gameId) {
      const state = await matchmakingStatus(session.user.id);
      return Response.json({ ok: true, state });
    }
    return Response.json({ ok: true, state: await matchmakingStatus(session.user.id) });
  } catch {
    return Response.json({ ok: false, error: "matchmaking_failed" }, { status: 500 });
  }
}

/** GET — опрос состояния подбора. */
export async function GET() {
  const session = await getSessionUser();
  if (!session) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });

  try {
    const state = await matchmakingStatus(session.user.id);
    return Response.json({ ok: true, state });
  } catch {
    return Response.json({ ok: false, error: "matchmaking_failed" }, { status: 500 });
  }
}

/** DELETE — выйти из очереди. */
export async function DELETE() {
  const session = await getSessionUser();
  if (!session) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });

  await leaveQueue(session.user.id);
  return Response.json({
    ok: true,
    state: { status: "idle", waitedSeconds: 0, window: 0, queueSize: 0 },
  });
}
