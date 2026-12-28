import { beforeEach, expect, test, vi } from "vitest";

const generateText = vi.hoisted(() => vi.fn());
vi.mock("ai", async (original) => ({
  ...(await original<typeof import("ai")>()),
  generateText,
}));

import { runThemes } from "./themes.server";

const input = { text: "My father kept every receipt in a shoebox.", known: ["fathers"] };

beforeEach(() => {
  generateText.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

test("keeps the theme with a real quote, drops the invented one, and forbids training", async () => {
  generateText.mockResolvedValue({
    output: {
      themes: [
        { name: "fathers", quote: "my father kept every receipt" },
        { name: "money", quote: "we never had enough" },
      ],
    },
  });
  expect(await runThemes(input)).toEqual({
    ok: true,
    themes: [{ name: "fathers", quote: "My father kept every receipt" }],
  });
  const sent = generateText.mock.calls[0]![0];
  expect(sent.instructions).toContain("fathers");
  expect(sent.providerOptions.gateway.disallowPromptTraining).toBe(true);
});

test.each([
  [{ name: "GatewayError" }, /isn't set up/],
  [{ statusCode: 402 }, /credit/],
  [{ statusCode: 429 }, /line/],
  [{ statusCode: 500, message: "shoebox" }, /try again/],
])("explains %o without logging the entry", async (error, message) => {
  generateText.mockRejectedValue(error);
  const r = await runThemes(input);
  expect(!r.ok && r.error).toMatch(message);
  expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("shoebox");
});
