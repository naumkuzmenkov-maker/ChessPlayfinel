import { resolveBotToken } from "@/lib/bot-config";
import { pollingStatus, startPolling, stopPolling } from "@/lib/bot-poller";

export const dynamic = "force-dynamic";

/** GET — состояние long polling. */
export async function GET() {
  return Response.json({ ok: true, polling: pollingStatus() });
}

/** POST — запустить long polling (если вебхук поставить нельзя). */
export async function POST() {
  const { token } = await resolveBotToken();
  if (!token) {
    return Response.json({ ok: false, error: "bot_token_missing" }, { status: 400 });
  }

  startPolling();
  return Response.json({ ok: true, polling: pollingStatus() });
}

/** DELETE — остановить long polling. */
export async function DELETE() {
  stopPolling();
  return Response.json({ ok: true, polling: pollingStatus() });
}
