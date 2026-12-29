import { CLOSE_MODEL, closeRead } from "../../shared/close-read.mjs";
import type { Ask } from "../../shared/recommend-core.mjs";
import type { CloseReadResult } from "./close-read.functions";
import { askWith } from "./recommend.server";

/** A long piece can take 35 seconds, and now and then the model stalls for good. */
const TIMEOUT_MS = 50_000;
const SECOND_TRY_MS = 20_000;

/**
 * The model's own reasoning ran to thousands of words and could take over a minute, so it's off and
 * the prompt asks for a short plan instead. When the first try is slow or breaks, a second one starts
 * beside it, and whichever answers first is used.
 */
const ask: Ask = async (prompt) => {
  const once = () =>
    askWith(process.env["DOGEAR_CLOSE_MODEL"] ?? CLOSE_MODEL, {
      reasoning: "none",
      timeout: TIMEOUT_MS,
    })(prompt);
  // A rewrite is optional polish, so it isn't worth a second try.
  if (prompt.name === "rewrite") return once();

  const first = once();
  const slow = new Promise<"slow">((done) => setTimeout(done, SECOND_TRY_MS, "slow"));
  try {
    const early = await Promise.race([first.then((answer) => ({ answer })), slow]);
    if (early !== "slow") return early.answer;
  } catch (e: unknown) {
    // A refusal, such as too many requests, won't change on a second try.
    const { statusCode } = (e ?? {}) as { statusCode?: number };
    if (statusCode && statusCode < 500) throw e;
  }
  console.warn("close reading: second try");
  try {
    return await Promise.any([first, once()]);
  } catch (e: unknown) {
    throw e instanceof AggregateError ? e.errors.at(-1) : e;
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
