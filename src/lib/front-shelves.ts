/** The bookcase at the top of the front page. It's a fixed display: picks never come from it. */
export type ShelfBook = {
  id: string;
  title: string;
  author: string;
  /** Open Library cover id. Books without one stand spine out. */
  cover: number | null;
};

const b = (id: string, title: string, author: string, cover: number | null = null): ShelfBook => ({
  id,
  title,
  author,
  cover,
});

export const FRONT_SHELVES: { name: string; books: ShelfBook[] }[] = [
  {
    name: "Novels",
    books: [
      b("OL17762217W", "Pachinko", "Min Jin Lee", 8044605),
      b("OL50548W", "Beloved", "Toni Morrison", 8261367),
      b("OL20150260W", "Normal People", "Sally Rooney", 8794265),
      b("OL27778127W", "Their Eyes Were Watching God", "Zora Neale Hurston"),
      b("OL59038W", "Never Let Me Go", "Kazuo Ishiguro"),
      b("OL891786W", "Things Fall Apart", "Chinua Achebe", 14553587),
      b("OL481143W", "White Teeth", "Zadie Smith", 14896222),
      b("OL495470W", "Invisible Man", "Ralph Ellison", 15104655),
      b("OL59048W", "The Remains of the Day", "Kazuo Ishiguro", 95742),
      b("OL4321141W", "The Secret History", "Donna Tartt"),
      b("OL1052133W", "The God of Small Things", "Arundhati Roy", 10513792),
    ],
  },
  {
    name: "Poetry",
    books: [
      b("OL16333W", "Leaves of Grass", "Walt Whitman", 15096270),
      b("OL2191788W", "The Black Unicorn", "Audre Lorde"),
      b("OL20027324W", "Night Sky with Exit Wounds", "Ocean Vuong", 12630676),
      b("OL17062866W", "Citizen", "Claudia Rankine", 7306622),
      b("OL17606111W", "Milk and Honey", "Rupi Kaur", 8743595),
      b("OL5732639W", "Crush", "Richard Siken"),
      b("OL1865549W", "Ariel", "Sylvia Plath", 33279),
      b("OL166445W", "Dream Work", "Mary Oliver", 6615731),
      b("OL19720501W", "Devotions", "Mary Oliver", 14801295),
      b("OL1998433W", "Autobiography of Red", "Anne Carson", 225443),
      b("OL20860886W", "Whereas", "Layli Long Soldier", 10176382),
    ],
  },
  {
    name: "Memoir",
    books: [
      b("OL22448002W", "Crying in H Mart", "Michelle Zauner", 11531019),
      b("OL5735175W", "Persepolis", "Marjane Satrapi", 12648921),
      b("OL24288714W", "Night", "Elie Wiesel"),
      b("OL1822441W", "The Woman Warrior", "Maxine Hong Kingston"),
      b("OL80021W", "I Know Why the Caged Bird Sings", "Maya Angelou", 15204144),
      b("OL500171W", "The Year of Magical Thinking", "Joan Didion", 13693),
      b("OL15474046W", "Just Kids", "Patti Smith", 6671098),
      b("OL1835957W", "Fun Home", "Alison Bechdel", 15167471),
      b("OL18139176W", "Educated", "Tara Westover", 8314077),
      b("OL17356252W", "When Breath Becomes Air", "Paul Kalanithi", 15270598),
    ],
  },
  {
    name: "Essays",
    books: [
      b("OL2683364W", "The Fire Next Time", "James Baldwin", 9860320),
      b("OL20653266W", "Minor Feelings", "Cathy Park Hong", 9298725),
      b("OL2191789W", "Sister Outsider", "Audre Lorde", 1940446),
      b("OL5814581W", "Bluets", "Maggie Nelson"),
      b("OL8262105W", "The White Album", "Joan Didion"),
      b("OL61326W", "Borderlands/La Frontera", "Gloria Anzaldúa", 15090383),
      b("OL39379W", "A Room of One’s Own", "Virginia Woolf", 6559057),
      b("OL16819897W", "Braiding Sweetgrass", "Robin Wall Kimmerer", 7281575),
      b("OL17573878W", "Bad Feminist", "Roxane Gay", 15161767),
      b("OL2683365W", "Notes of a Native Son", "James Baldwin", 6545174),
      b("OL43100620W", "Slouching Towards Bethlehem", "Joan Didion", 15116612),
    ],
  },
];
