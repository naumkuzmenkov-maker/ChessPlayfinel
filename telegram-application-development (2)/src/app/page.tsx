import ChessApp from "@/components/chess-app";
import { listMyGames } from "@/lib/games";
import { getSessionUser } from "@/lib/session";
import { listOwnedSkins, toProfileDTO } from "@/lib/users";

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<{ join?: string | string[] }>;
};

export default async function Page({ searchParams }: PageProps) {
  const params = await searchParams;
  const rawJoin = Array.isArray(params.join) ? params.join[0] : params.join;
  const joinCode = rawJoin ? rawJoin.trim().toUpperCase().slice(0, 6) : null;

  const session = await getSessionUser();

  const initialProfile = session ? toProfileDTO(session.user) : null;
  const initialOwnedSkins = session ? await listOwnedSkins(session.user.id) : [];
  const initialGames = session ? await listMyGames(session.user.id) : [];

  return (
    <ChessApp
      initialProfile={initialProfile}
      initialOwnedSkins={initialOwnedSkins}
      initialGames={initialGames}
      initialMode={session ? session.mode : null}
      initialJoinCode={joinCode}
    />
  );
}
