export const MAX_THEMES: number;
export const MAX_KNOWN: number;
export const themeSchema: Record<string, unknown>;
export function themeInstructions(known?: string[]): string;
export function cleanName(name: unknown): string;
export function checkThemes(
  raw: unknown,
  text: string,
): { themes: { name: string; quote: string }[]; dropped: number };
