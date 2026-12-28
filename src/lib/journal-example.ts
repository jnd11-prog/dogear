import { daysBefore, localDay, sortEntries, type Entry, type Theme } from "./journal";

const t = (name: string, quote: string | null = null): Theme => ({ name, quote });

type Row = [
  daysAgo: number,
  kind: Entry["kind"],
  title: string,
  author: string,
  feeling: Entry["feeling"],
  text: string,
  themes: Theme[],
];

const COVERS: Record<string, number> = {
  Pachinko: 8044605,
  Brooklyn: 5722548,
  "Minor Feelings": 9298725,
  Severance: 10622831,
  "Convenience Store Woman": 10286242,
  "Klara and the Sun": 10648686,
};

// Invented entries for the "see an example" button. They are shown, never saved.
const ROWS: Row[] = [
  [
    4,
    "wrote",
    "Sunday call",
    "",
    null,
    "Mama asked if I ate. I said yes before she finished asking. We both know it's how we say the other thing.",
    [
      t("family", "Mama asked if I ate"),
      t("distance", "We both know it's how we say the other thing"),
    ],
  ],
  [
    16,
    "read",
    "Pachinko",
    "Min Jin Lee",
    "loved",
    "Four generations and nobody gets to rest. I kept thinking about who paid for me to sit here and read it.",
    [
      t("family", "Four generations and nobody gets to rest"),
      t("sacrifice", "who paid for me to sit here and read it"),
    ],
  ],
  [
    29,
    "wrote",
    "The good coat",
    "",
    null,
    "She sent the coat before the snow. It still smells like the closet in the old house.",
    [t("distance", "She sent the coat before the snow"), t("home", "the closet in the old house")],
  ],
  [
    47,
    "read",
    "Brooklyn",
    "Colm Tóibín",
    "loved",
    "She leaves and then home stops being one place. I had to put it down on the train.",
    [t("home", "home stops being one place"), t("distance", "She leaves")],
  ],
  [
    70,
    "wrote",
    "Group project",
    "",
    null,
    "I redid everyone's slides at 1am and told them it was no trouble.",
    [t("work", "I redid everyone's slides at 1am")],
  ],
  [
    81,
    "read",
    "Minor Feelings",
    "Cathy Park Hong",
    "fine",
    "Sharp about being told your anger is too small to count. The part about friendship stayed with me most.",
    [
      t("anger", "your anger is too small to count"),
      t("friendship", "The part about friendship stayed with me most"),
    ],
  ],
  [
    104,
    "read",
    "Severance",
    "Ling Ma",
    "loved",
    "She keeps going to the office after the world ends. I laughed and then I checked my email.",
    [t("work", "She keeps going to the office after the world ends")],
  ],
  [
    118,
    "wrote",
    "Shift notes",
    "",
    null,
    "Nine hours on my feet and the tip jar had a button in it.",
    [t("work", "Nine hours on my feet")],
  ],
  [
    139,
    "read",
    "Convenience Store Woman",
    "Sayaka Murata",
    "loved",
    "The store makes more sense to her than people do. Some weeks I get it.",
    [
      t("work", "The store makes more sense to her"),
      t("loneliness", "more sense to her than people do"),
    ],
  ],
  [
    163,
    "wrote",
    "First week",
    "",
    null,
    "I ate lunch in the stairwell so nobody would see me eating alone.",
    [t("loneliness", "nobody would see me eating alone")],
  ],
  [
    181,
    "read",
    "Klara and the Sun",
    "Kazuo Ishiguro",
    "fine",
    "A robot waits in a shop window for someone to choose her. Lonely in a very polite way.",
    [t("loneliness", "Lonely in a very polite way")],
  ],
];

export const exampleEntries = (today = localDay()): Entry[] =>
  sortEntries(
    ROWS.map(([daysAgo, kind, title, author, feeling, text, themes], i) => ({
      id: `example-${i}`,
      date: daysBefore(today, daysAgo),
      kind,
      title,
      author,
      feeling,
      text,
      themes,
      ...(COVERS[title] ? { cover: COVERS[title] } : {}),
    })),
  );
