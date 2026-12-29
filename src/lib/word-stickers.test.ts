import { describe, expect, it } from "vitest";
import { squares, stickers } from "./word-stickers";

const words = (text: string) => stickers(text).filter((s) => s.kind === "word");

describe("stickers", () => {
  it("keeps the first and last letter and covers the rest", () => {
    expect(words("receipt")[0]).toMatchObject({ first: "r", last: "t", middle: 5 });
    expect(words("a")[0]).toMatchObject({ first: "a", last: "", middle: 0 });
  });
  it("gives the same word the same sticker, whatever its case or apostrophe", () => {
    const [a, b, c, d] = words("Home home didn’t didn't");
    const look = (s: typeof a) => s && [s.shape, s.color, s.second];
    expect(look(a)).toEqual(look(b));
    expect(look(c)).toEqual(look(d));
  });
  it("never pairs a color with itself", () => {
    for (const s of words("one two three four five six seven eight nine ten eleven twelve"))
      expect(s.color).not.toBe(s.second);
  });
  it("marks pauses big, other stops small, and keeps line breaks", () => {
    expect(stickers("so — ok.\nyes").map((s) => (s.kind === "stop" ? s.size : s.kind))).toEqual([
      "word",
      "big",
      "word",
      "small",
      "break",
      "word",
    ]);
  });
  it("points back at the text", () => {
    const text = "Nguyễn kept every receipt";
    for (const s of words(text)) expect(text.slice(s.from, s.to).normalize("NFC")).toBe(s.word);
  });
  it("counts more squares for a longer text", () => {
    expect(squares(stickers("a longer text"))).toBeGreaterThan(squares(stickers("a text")));
  });
});
