// Experimental ranking only. No network access and no production call sites.
import { checkPicks } from "./recommend-core.mjs";

export function cosineSimilarity(a, b) {
  if (
    !Array.isArray(a) ||
    !Array.isArray(b) ||
    a.length !== b.length ||
    !a.length ||
    !a.every(Number.isFinite) ||
    !b.every(Number.isFinite)
  ) {
    throw new Error("Invalid embedding vectors");
  }
  const scaleA = a.reduce((scale, value) => Math.max(scale, Math.abs(value)), 0);
  const scaleB = b.reduce((scale, value) => Math.max(scale, Math.abs(value)), 0);
  if (!scaleA || !scaleB) return 0;
  let dot = 0,
    normA = 0,
    normB = 0;
  for (let i = 0; i < a.length; i++) {
    const x = a[i] / scaleA,
      y = b[i] / scaleB;
    dot += x * y;
    normA += x * x;
    normB += y * y;
  }
  return Math.max(-1, Math.min(1, dot / Math.sqrt(normA * normB)));
}

// The text embedded for each book must be derived only from saved catalog metadata.
export function bookEmbeddingText(book) {
  return [book.title, book.author, ...(book.subjects ?? [])].filter(Boolean).join("\n");
}

export function rankSemantic(queryVector, candidates, bookVectors) {
  if (!Array.isArray(candidates) || candidates.length < 3) throw new Error("Need three candidates");
  const ids = candidates.map((b) => b.id);
  if (ids.some((id) => typeof id !== "string" || !id) || new Set(ids).size !== ids.length) {
    throw new Error("Candidate IDs must be unique");
  }
  const ranked = candidates
    .map((book, i) => {
      if (!Object.hasOwn(bookVectors, book.id)) throw new Error("Missing embedding: " + book.id);
      return { book, i, score: cosineSimilarity(queryVector, bookVectors[book.id]) };
    })
    .sort((a, b) => b.score - a.score || a.i - b.i);
  // Reuse the app's existing diversity, catalog membership and duplicate rules.
  const { picks } = checkPicks(
    { picks: ranked.map(({ book }) => ({ id: book.id })) },
    ids,
    candidates,
  );
  const scores = new Map(ranked.map(({ book, score }) => [book.id, score]));
  const books = new Map(candidates.map((book) => [book.id, book]));
  return picks.map(({ id }) => ({ book: books.get(id), score: scores.get(id) }));
}

export async function semanticRank(text, candidates, embed) {
  // Provider injection is deliberate: the caller controls where text goes.
  const vectors = await embed([text, ...candidates.map(bookEmbeddingText)]);
  if (!Array.isArray(vectors) || vectors.length !== candidates.length + 1)
    throw new Error("Unexpected embedding count");
  return rankSemantic(
    vectors[0],
    candidates,
    Object.fromEntries(candidates.map((book, i) => [book.id, vectors[i + 1]])),
  );
}
