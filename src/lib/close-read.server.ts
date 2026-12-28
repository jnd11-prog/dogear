import { CLOSE_MODEL, closeRead } from "../../shared/close-read.mjs";
import type { Ask } from "../../shared/recommend-core.mjs";
import type { CloseReadResult } from "./close-read.functions";
import { askWith } from "./recommend.server";

/**
 * The model's own reasoning ran to thousands of words and could take over a minute, so it's off and
 * the prompt asks for a short plan instead. One stalled try gets one more.
 */
const ask: Ask = async (prompt) => {
  const once = askWith(process.env["DOGEAR_CLOSE_MODEL"] ?? CLOSE_MODEL, {
    reasoning: "none",
    timeout: 30_000,
  });
  try {
    return await once(prompt);
  } catch (e: unknown) {
    const { name, statusCode } = (e ?? {}) as { name?: string; statusCode?: number };
    // A refusal won't change on a second try, and a rewrite isn't worth waiting for twice.
    if (prompt.name === "rewrite" || (statusCode && statusCode < 500)) throw e;
    console.warn("close reading retried", statusCode ?? name);
    return once(prompt);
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
