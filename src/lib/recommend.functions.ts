import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { MAX_CHARS, MAX_EXCLUDE, MIN_CHARS } from "../../shared/limits.mjs";
import type { Book } from "../../shared/open-books.mjs";

export type { Book };

const Input = z.object({
  text: z.string().trim().min(MIN_CHARS, "Write at least a few sentences.").max(MAX_CHARS),
  mode: z.enum(["mirror", "challenge", "surprise"]),
  exclude: z.array(z.string()).max(MAX_EXCLUDE).default([]),
});

export type RecommendResult =
  | {
      ok: true;
      themes: string[];
      voice: string;
      trend: { id: string; label: string };
      picks: { book: Book; why: string }[];
    }
  | { ok: false; error: string };

export const recommendBooks = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data }): Promise<RecommendResult> => {
    const { overLimit } = await import("./ai-limit.server");
    const over = await overLimit("books");
    if (over) return over;
    const { runRecommendation } = await import("./recommend.server");
    // Writing is analyzed in memory only and never stored or logged.
    return runRecommendation(data);
  });
