import { beforeEach, expect, test, vi } from "vitest";

const generateText = vi.hoisted(() => vi.fn());
vi.mock("ai", async (original) => ({
  ...(await original<typeof import("ai")>()),
  generateText,
}));

import { runRecommendation } from "./recommend.server";

const input = {
  text: "My father kept every receipt in a shoebox.",
  mode: "mirror" as const,
  exclude: [],
};
const docs = [1, 2, 3, 4].map((n) => ({
  key: `/works/OL${n}W`,
  title: `Book ${n}`,
  author_name: ["Someone"],
  subject: ["Grief"],
}));
// Searches are cached, so each test asks for its own subject.
const reading = (subject: string) => ({
  output: {
    themes: ["grief"],
    voice: "quiet",
    subjects: [subject],
    trend: "collective-kinship",
  },
});
const picks = (...ns: number[]) => ({
  output: { picks: ns.map((n) => ({ id: `OL${n}W`, why: "it has receipts too" })) },
});

beforeEach(() => {
  generateText.mockReset();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, json: async () => ({ docs }) })),
  );
});

test("asks the gateway not to allow training on the writing, and drops repeated books", async () => {
  generateText.mockResolvedValueOnce(reading("memory")).mockResolvedValueOnce(picks(1, 1, 2, 3));
  const r = await runRecommendation(input);
  expect(r.ok && r.picks.map((p) => p.book.title)).toEqual(["Book 1", "Book 2", "Book 3"]);
  expect(r.ok && r.trend).toEqual({ id: "collective-kinship", label: "Collective Kinship" });
  expect(generateText).toHaveBeenCalledTimes(2);
  for (const [sent] of generateText.mock.calls) {
    expect(sent.model).toMatch(/^[a-z]+\/.+/);
    expect(sent.providerOptions.gateway.disallowPromptTraining).toBe(true);
  }
});

test("sends the book catalog the subjects and none of the writing", async () => {
  generateText.mockResolvedValueOnce(reading("grief")).mockResolvedValueOnce(picks(1, 2, 3));
  await runRecommendation(input);
  const urls = vi.mocked(fetch).mock.calls.map(([u]) => String(u));
  expect(urls.length).toBeGreaterThan(0);
  expect(urls.join()).toContain("grief");
  expect(urls.join()).not.toMatch(/receipt|shoebox|father/);
});

test("says so when the book catalog is down", async () => {
  generateText.mockResolvedValueOnce(reading("marriage"));
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: false, status: 500 })),
  );
  const r = await runRecommendation(input);
  expect(!r.ok && r.error).toMatch(/catalog/);
});

const stalled = () => ({ name: "GatewayResponseError", statusCode: 500 });

test("asks once more when the model stalls", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  generateText
    .mockResolvedValueOnce(reading("widows"))
    .mockRejectedValueOnce(stalled())
    .mockResolvedValueOnce(picks(1, 2, 3));
  const r = await runRecommendation(input);
  expect(r.ok && r.picks).toHaveLength(3);
  for (const [sent] of generateText.mock.calls) expect(sent.timeout).toBeGreaterThan(0);
});

test("gives up after the second stall", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  generateText.mockRejectedValue(stalled());
  const r = await runRecommendation(input);
  expect(!r.ok && r.error).toMatch(/try again/);
  expect(generateText).toHaveBeenCalledTimes(2);
});

test.each([
  [{ name: "GatewayError" }, /not configured/],
  [{ statusCode: 403 }, /not configured/],
  [{ statusCode: 402 }, /credits/],
  [{ statusCode: 429 }, /line right now/],
  [{ statusCode: 500 }, /try again/],
])("explains %o without logging the writing", async (error, message) => {
  generateText.mockRejectedValue(error);
  const r = await runRecommendation(input);
  expect(!r.ok && r.error).toMatch(message);
  expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain("shoebox");
});
