import { listMyGames } from "@/lib/games";
import { getSessionUser } from "@/lib/session";
import { listOwnedSkins, toProfileDTO } from "@/lib/users";
import type { MeResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSessionUser();
  if (!session) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });

  const payload: MeResponse = {
    ok: true,
    profile: toProfileDTO(session.user),
    ownedSkins: await listOwnedSkins(session.user.id),
    games: await listMyGames(session.user.id),
  };
  return Response.json(payload);
}
