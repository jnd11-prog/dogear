import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { Book } from "../../shared/open-books.mjs";

export type { Book };

const Input = z.object({
  text: z.string().trim().min(40, "Write at least a few sentences.").max(6000),
  mode: z.enum(["mirror", "challenge", "surprise"]),
  exclude: z.array(z.string()).max(100).default([]),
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
