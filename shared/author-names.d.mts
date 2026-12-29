type Named = { author: string; authorKey?: string | undefined };
export function needsLatin(name: string): boolean;
export function latinName(record: unknown): string | null;
export function latinAuthors<T extends Named>(
  books: T[],
  options?: { fetchImpl?: typeof fetch; max?: number; init?: RequestInit },
): Promise<Omit<T, "authorKey">[]>;
