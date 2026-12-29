export type Span = [start: number, end: number];
export type Measure = {
  words: number;
  sentences: number;
  pauses: number;
  longest: number;
  shortest: number;
  repeated: { word: string; count: number }[];
};
export function sentences(text: string): Span[];
export function measure(text: string): Measure;
export function pauses(text: string): Span[];
export function repeats(text: string, words: string[]): Span[];
