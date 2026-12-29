import { Output, generateText, jsonSchema } from "ai";
import { DEFAULT_MODEL, recommend, type Ask, type Mode } from "../../shared/recommend-core.mjs";
import type { RecommendResult } from "./recommend.functions";

/** How hard the model may think, and when to stop waiting for it. */
type Limits = { reasoning?: "none"; timeout?: number };

export const askWith =
  (model: string, limits: Limits = {}): Ask =>
  async ({ instructions, text, schema }) => {
    const { output } = await generateText({
      // A plain "provider/model" name goes through Vercel AI Gateway. On Vercel the deployment signs
      // itself in; anywhere else it needs AI_GATEWAY_API_KEY.
      model,
      instructions,
      messages: [{ role: "user", content: text }],
      output: Output.object({ schema: jsonSchema<unknown>(schema) }),
      maxRetries: 0,
      ...(limits.reasoning && { reasoning: limits.reasoning }),
      ...(limits.timeout && { timeout: limits.timeout }),
      providerOptions: {
        gateway: {
          disallowPromptTraining: true,
          ...(limits.reasoning && { sort: "tps" as const }),
        },
        openai: { forceReasoning: true, reasoningEffort: "low", store: false },
      },
    });
    return output;
  };

/** A whole search takes about 20 seconds, so one answer that takes longer than this has stalled. */
const TIMEOUT_MS = 20_000;

/** Stops waiting for a stalled model and asks once more. A rewrite is optional, so it isn't asked again. */
export const ask: Ask = async (prompt) => {
  const once = () =>
    askWith(process.env["DOGEAR_MODEL"] ?? DEFAULT_MODEL, { timeout: TIMEOUT_MS })(prompt);
  try {
    return await once();
  } catch (e: unknown) {
    // The gateway reports a timeout as a 500. A refusal, such as too many requests, won't change.
    const { statusCode } = (e ?? {}) as { statusCode?: number };
    if (prompt.name === "rewrite" || (statusCode && statusCode < 500)) throw e;
    console.warn(`${prompt.name}: second try`);
    return once();
  }
};

export async function runRecommendation(input: {
  text: string;
  mode: Mode;
  exclude: string[];
}): Promise<RecommendResult> {
  try {
    const { themes, voice, trend, picks } = await recommend(input, { ask });
    return { ok: true, themes, voice, trend, picks };
  } catch (e: unknown) {
    const { name, statusCode, message } = (e ?? {}) as {
      name?: string;
      statusCode?: number;
      message?: string;
    };
    const status = statusCode ?? name;
    if (status === 429)
      return { ok: false, error: "There's a line right now. Try again in a moment." };
    // These two are our own messages, about the book catalog.
    if ((status === 404 || status === 503) && name === "Error" && message)
      return { ok: false, error: message };
    // The SDK renames a missing sign-in to one of these two, without a status.
    if (
      status === 401 ||
      status === 403 ||
      name === "GatewayAuthenticationError" ||
      name === "GatewayError"
    ) {
      console.error("recommend failed", status);
      return { ok: false, error: "AI is not configured." };
    }
    if (status === 402) return { ok: false, error: "AI credits are used up for now." };
    console.error("recommend failed", status);
    return { ok: false, error: "We couldn't read that just now. Please try again." };
  }
}
