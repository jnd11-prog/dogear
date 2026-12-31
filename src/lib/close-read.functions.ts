import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Reading } from "../../shared/close-read.mjs";
import { MAX_CHARS, MIN_CHARS } from "../../shared/limits.mjs";

export type { Reading };
export type CloseReadResult =
  { ok: true; reading: Reading | { care: true } } | { ok: false; error: string };

const Input = z.object({ text: z.string().trim().min(MIN_CHARS).max(MAX_CHARS) });

export const readClosely = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data }): Promise<CloseReadResult> => {
    const { overLimit } = await import("./ai-limit.server");
    const over = await overLimit("close");
    if (over) return over;
    const { runCloseRead } = await import("./close-read.server");
    // Writing is read in memory only and never stored or logged.
    return runCloseRead(data.text);
  });
