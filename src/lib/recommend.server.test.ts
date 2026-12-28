import { beforeEach, expect, test, vi } from "vitest";

const generateText = vi.hoisted(() => vi.fn());
vi.mock("ai", async (original) => ({
  ...(await original<typeof import("ai")>()),
  generateText,
}));

import { BOOKS } from "./books";
import { runRecommendation } from "./recommend.server";

const input = {
  text: "My father kept every receipt in a shoebox.",
  mode: "mirror" as const,
  exclude: [],
};
const pick = (i: number) => ({ id: BOOKS[i]!.id, why: "because" });

beforeEach(() => {
  generateText.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

test("asks the gateway not to allow training on the writing, and drops repeated books", async () => {
  generateText.mockResolvedValue({
    output: { themes: ["grief"], voice: "quiet", picks: [pick(0), pick(0), pick(1), pick(2)] },
  });
  const r = await runRecommendation(input);
  expect(r.ok && r.picks.map((p) => p.id)).toEqual([0, 1, 2].map((i) => BOOKS[i]!.id));
  const sent = generateText.mock.calls[0]![0];
  expect(sent.model).toMatch(/^[a-z]+\/.+/);
  expect(sent.providerOptions.gateway.disallowPromptTraining).toBe(true);
});

test.each([
  [{ name: "GatewayError" }, /not configured/],
  [{ statusCode: 403 }, /not configured/],
  [{ statusCode: 402 }, /credits/],
  [{ statusCode: 429 }, /pila/],
  [{ statusCode: 500 }, /try again/],
])("explains %o without logging the writing", async (error, message) => {
  generateText.mockRejectedValue(error);
  const r = await runRecommendation(input);
  expect(!r.ok && r.error).toMatch(message);
  expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("shoebox");
});
