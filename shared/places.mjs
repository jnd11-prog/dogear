// Where the books come from. Every request draws one country from each group, so two requests rarely
// search the same part of the shelves and one region can't take all the picks.
export const REGIONS = {
  "East Asia": ["Japan", "China", "South Korea", "Taiwan", "Hong Kong"],
  "Southeast Asia": [
    "Indonesia",
    "the Philippines",
    "Vietnam",
    "Malaysia",
    "Singapore",
    "Thailand",
    "Myanmar",
    "Cambodia",
  ],
  "the West": [
    "the United States",
    "Britain",
    "Ireland",
    "Canada",
    "Australia",
    "France",
    "Germany",
    "Italy",
    "Spain",
    "Portugal",
    "Norway",
    "Greece",
  ],
  "the rest of the world": [
    "India",
    "Pakistan",
    "Sri Lanka",
    "Bangladesh",
    "Iran",
    "Turkey",
    "Egypt",
    "Lebanon",
    "Palestine",
    "Nigeria",
    "Kenya",
    "Ghana",
    "Zimbabwe",
    "South Africa",
    "Mexico",
    "Argentina",
    "Chile",
    "Colombia",
    "Brazil",
    "Haiti",
    "Jamaica",
    "Trinidad",
    "Poland",
    "Hungary",
    "Ukraine",
    "Russia",
  ],
};
export const WRITERS_PER_PLACE = 3;

const one = (list, random) => list[Math.floor(random() * list.length)];
export const drawPlaces = (random = Math.random) =>
  Object.values(REGIONS).map((countries) => one(countries, random));

/** How the catalog files books set in a place. Western ones are left out, because they'd fill the list. */
export const placeSubjects = (places) =>
  places
    .filter((p) => !REGIONS["the West"].includes(p))
    .map((p) => p.toLowerCase().replace(/^the |^south (?=korea)/, ""));

const words = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .match(/\p{L}+/gu) ?? [];

/**
 * Checks the writers a model named. Only well-formed names go to the catalog, and never one that
 * shares a word with the writing, because that could be someone the writer knows.
 */
export function cleanWriters(raw, places, text = "") {
  const inText = new Set(words(text));
  const out = [];
  for (const w of Array.isArray(raw) ? raw : []) {
    const name = typeof w?.name === "string" ? w.name.replace(/\s+/g, " ").trim() : "";
    if (!places.includes(w?.place) || name.length > 40 || !/^\p{L}[\p{L}\p{M} .'’-]+$/u.test(name))
      continue;
    const parts = words(name);
    if (parts.length < 2 || parts.some((p) => p.length > 2 && inText.has(p))) continue;
    if (
      out.some((o) => o.name === name) ||
      out.filter((o) => o.place === w.place).length >= WRITERS_PER_PLACE
    )
      continue;
    out.push({ name, place: w.place });
  }
  return out;
}

/** Same words in any order, so "Kang Han" is Han Kang and "Yōko Ogawa" is Yoko Ogawa. */
export const sameWriter = (a, b) => {
  const [x, y] = [words(a), words(b)];
  return x.length > 1 && x.every((w) => y.includes(w));
};
