import { createHmac } from "node:crypto";
import { getRequestHeader } from "@tanstack/react-start/server";
import { DAILY, connection, countUse, today, type AiKind } from "./ai-limit";

/**
 * Null when this visitor can go ahead, or the message to show them. The address is saved only as a
 * keyed hash that changes every day. Vercel sets x-real-ip itself, so a visitor can't make one up.
 */
export async function overLimit(kind: AiKind): Promise<{ ok: false; error: string } | null> {
  const ip = getRequestHeader("x-real-ip");
  const { configured, db, prepared } = await import("./social/db.server");
  if (!ip || !configured()) return null;
  try {
    await prepared();
    const { secret } = await import("./social/auth.server");
    const day = today();
    const visitor = createHmac("sha256", secret())
      .update(`ai use ${day} ${connection(ip)}`)
      .digest("hex");
    if (await countUse(db, visitor, kind, day)) return null;
  } catch (e: unknown) {
    // A database problem shouldn't take the AI features down with it.
    const { name, code } = (e ?? {}) as { name?: string; code?: string };
    console.error("ai limit failed", code ?? name);
    return null;
  }
  const { max, what } = DAILY[kind];
  return {
    ok: false,
    error: `Your connection has used its ${max} ${what} for today. The count starts over at midnight UTC.`,
  };
}
