import { db } from "@/db";
import { sessions } from "@/db/schema";
import { createSession, getSessionUser, isSecureRequest } from "@/lib/session";
import { resolveBotToken } from "@/lib/bot-config";
import { verifyInitData } from "@/lib/telegram";
import {
  createGuestUser,
  listOwnedSkins,
  toProfileDTO,
  upsertTelegramUser,
} from "@/lib/users";
import type { AuthResponse } from "@/lib/types";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const secure = isSecureRequest(request);

  let initData = "";
  try {
    const body: unknown = await request.json();
    if (body && typeof body === "object" && typeof (body as { initData?: unknown }).initData === "string") {
      initData = (body as { initData: string }).initData;
    }
  } catch {
    // пустое тело — работаем в гостевом режиме
  }

  const existing = await getSessionUser();

  // --- Вход через Telegram -------------------------------------------------
  if (initData) {
    const { token } = await resolveBotToken();
    if (!token) {
      return Response.json(
        {
          ok: false,
          error: "bot_token_missing",
          message: "Сервер не знает TELEGRAM_BOT_TOKEN, поэтому подпись initData проверить нельзя.",
        },
        { status: 400 },
      );
    }

    const check = verifyInitData(initData, token);
    if (!check.ok) {
      return Response.json(
        { ok: false, error: check.reason, message: "Подпись initData недействительна." },
        { status: 401 },
      );
    }

    const user = await upsertTelegramUser(check.user);
    if (!(existing && existing.mode === "telegram" && existing.user.id === user.id)) {
      await createSession(user.id, "telegram", secure);
    }

    const payload: AuthResponse = {
      ok: true,
      mode: "telegram",
      profile: toProfileDTO(user),
      ownedSkins: await listOwnedSkins(user.id),
    };
    return Response.json(payload);
  }

  // --- Гостевой демо-режим -------------------------------------------------
  if (existing) {
    const payload: AuthResponse = {
      ok: true,
      mode: existing.mode,
      profile: toProfileDTO(existing.user),
      ownedSkins: await listOwnedSkins(existing.user.id),
    };
    return Response.json(payload);
  }

  const guest = await createGuestUser();
  await createSession(guest.id, "guest", secure);

  const payload: AuthResponse = {
    ok: true,
    mode: "guest",
    profile: toProfileDTO(guest),
    ownedSkins: await listOwnedSkins(guest.id),
  };
  return Response.json(payload);
}

export async function DELETE() {
  const existing = await getSessionUser();
  if (existing) {
    await db.delete(sessions).where(eq(sessions.token, existing.token));
  }
  const response = Response.json({ ok: true });
  response.headers.append("set-cookie", "tgmini_sid=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax");
  return response;
}
