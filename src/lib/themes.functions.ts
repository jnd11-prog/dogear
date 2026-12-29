import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const Input = z.object({
  text: z.string().trim().min(40).max(6000),
  known: z.array(z.string().max(40)).max(40).default([]),
});

export type ThemesResult =
  { ok: true; themes: { name: string; quote: string }[] } | { ok: false; error: string };

export const findThemes = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data }): Promise<ThemesResult> => {
    const { overLimit } = await import("./ai-limit.server");
    const over = await overLimit("themes");
    if (over) return over;
    const { runThemes } = await import("./themes.server");
    // The entry is read in memory only and never stored or logged.
    return runThemes(data);
  });
