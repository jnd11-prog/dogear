import type { CSSProperties } from "react";

export type OnShelf = { title: string; author: string; cover?: number | null | undefined };

// Any steady number works. It only has to give a book the same color and height every time.
export const seed = (s: string) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);

/** How tall a book stands, so a shelf of covers isn't a perfect line. */
export const height = (b: OnShelf) =>
  ({ "--h": `${136 + (seed(b.title) % 15)}px` }) as CSSProperties;
