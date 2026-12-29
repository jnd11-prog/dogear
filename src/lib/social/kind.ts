import {
  englishDataset,
  englishRecommendedTransformers,
  RegExpMatcher,
  type DataSet,
} from "obscenity";

/**
 * Checks words other readers will see, before they're saved. Names are held to the whole list. Reviews
 * can swear and can talk about hard subjects, because books do, so there only slurs are turned away.
 */
const NAMES = new Set(["dick"]);
const SLURS = new Set(
  ["abeed", "africoon", "arabush", "boonga", "chingchong", "chink", "kike", "nigger", "tranny"], //
);

type Words = typeof englishDataset extends DataSet<infer T> ? T : never;
const matcher = (drop: (word: string) => boolean) => {
  // removePhrasesIf changes the set it's called on, so each matcher starts from its own copy.
  const words = new (englishDataset.constructor as new () => DataSet<Words>)()
    .addAll(englishDataset)
    .removePhrasesIf((p) => drop((p.metadata as { originalWord: string }).originalWord));
  return new RegExpMatcher({ ...words.build(), ...englishRecommendedTransformers });
};
const forNames = matcher((word) => NAMES.has(word));
const forReviews = matcher((word) => !SLURS.has(word));

export const cleanAsName = (text: string) => !forNames.hasMatch(text.replace(/_/g, " "));
export const cleanAsReview = (text: string) => !forReviews.hasMatch(text);
