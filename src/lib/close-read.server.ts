import { CLOSE_MODEL, closeRead } from "../../shared/close-read.mjs";
import type { Ask } from "../../shared/recommend-core.mjs";
import type { CloseReadResult } from "./close-read.functions";
import { askWith } from "./recommend.server";

/** Lets the model think a little. If that takes too long, it answers without thinking. */
const ask: Ask = async (prompt) => {
  const model = process.env["DOGEAR_CLOSE_MODEL"] ?? CLOSE_MODEL;
  const quick = askWith(model, { reasoning: "none", timeout: 25_000 });
  if (prompt.name === "rewrite") return quick(prompt);
  try {
    return await askWith(model, { reasoning: "low", timeout: 40_000 })(prompt);
  } catch (e: unknown) {
    const { name, statusCode } = (e ?? {}) as { name?: string; statusCode?: number };
    // A refusal won't change on a second try.
    if (statusCode && statusCode < 500) throw e;
    console.warn("close reading retried", statusCode ?? name);
    return quick(prompt);
  }
};

export async function runCloseRead(text: string): Promise<CloseReadResult> {
  try {
    const reading = await closeRead(text, { ask });
    return reading
      ? { ok: true, reading }
      : { ok: false, error: "We couldn't find a pattern to mark. A longer piece might show one." };
  } catch (e: unknown) {
    const { name, statusCode } = (e ?? {}) as { name?: string; statusCode?: number };
    // Only the status. The error itself can hold the writing.
    console.error("close reading failed", statusCode ?? name);
    return {
      ok: false,
      error:
        statusCode === 429
          ? "There's a line for close readings right now. Try again in a minute."
          : "We couldn't annotate your writing just now. Try again in a minute.",
    };
  }
}
