import { CLOSE_MODEL, closeRead } from "../../shared/close-read.mjs";
import type { CloseReadResult } from "./close-read.functions";
import { askWith } from "./recommend.server";

export async function runCloseRead(text: string): Promise<CloseReadResult> {
  try {
    const reading = await closeRead(text, {
      ask: askWith(process.env["DOGEAR_CLOSE_MODEL"] ?? CLOSE_MODEL),
    });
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
