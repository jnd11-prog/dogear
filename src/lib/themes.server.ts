import { checkThemes, themeInstructions, themeSchema } from "../../shared/themes.mjs";
import { ask } from "./recommend.server";
import type { ThemesResult } from "./themes.functions";

export async function runThemes({
  text,
  known,
}: {
  text: string;
  known: string[];
}): Promise<ThemesResult> {
  try {
    const answer = await ask({
      name: "themes",
      instructions: themeInstructions(known),
      text,
      schema: themeSchema,
    });
    return { ok: true, themes: checkThemes(answer, text).themes };
  } catch (e: unknown) {
    const { name, statusCode } = (e ?? {}) as { name?: string; statusCode?: number };
    // Only the status. The error itself can hold the entry.
    console.error("themes failed", statusCode ?? name);
    return { ok: false, error: explain(statusCode, name) };
  }
}

function explain(status?: number, name?: string) {
  if (status === 429)
    return "There's a line right now. Your entry is saved, so try again in a minute.";
  if (status === 402)
    return "Dogear's AI credit is used up for now. Your entry is saved, and you can add themes yourself.";
  if (status === 401 || status === 403 || name?.startsWith("Gateway"))
    return "The AI isn't set up here. Your entry is saved, and you can add themes yourself.";
  return "Dogear couldn't read this one just now. Your entry is saved, so you can try again.";
}
