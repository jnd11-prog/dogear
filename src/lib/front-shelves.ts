import { seed } from "./on-shelf";

/** The bookcase at the top of the front page. Each visit shows a different part of it. Picks never come from it. */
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

const SHELVES: { name: string; books: ShelfBook[] }[] = [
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
      b("OL17334243W", "The Vegetarian", "Han Kang", 8469702),
      b("OL46456364W", "Kitchen", "Banana Yoshimoto", 15636002),
      b("OL34965326W", "Beauty Is a Wound", "Eka Kurniawan", 15097261),
      b("OL20658092W", "The Mountains Sing", "Nguyễn Phan Quế Mai", 12886419),
      b("OL19762925W", "Insurrecto", "Gina Apostol", 15419768),
      b("OL1622789W", "Noli Me Tángere", "José Rizal", 15106969),
      b("OL16807680W", "The Garden of Evening Mists", "Tan Twan Eng", 10182884),
      b("OL307247W", "This Earth of Mankind", "Pramoedya Ananta Toer", 12727182),
      b("OL2946524W", "The Sorrow of War", "Bảo Ninh", 7090250),
      b("OL24520152W", "Love in the Big City", "Sang Young Park", 13246002),
      b("OL1731119W", "Pedro Páramo", "Juan Rulfo", 9286827),
      b("OL1002120W", "The Hour of the Star", "Clarice Lispector", 598137),
      b("OL20006635W", "Smaller and Smaller Circles", "F. H. Batacan", 10628972),
      b("OL4188238W", "Rashōmon", "Ryūnosuke Akutagawa", 7890062),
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
      b("OL308575W", "Gitanjali", "Rabindranath Tagore", 12621831),
      b("OL1758674W", "The Narrow Road to the Deep North", "Matsuo Bashō", 6543070),
      b("OL21361843W", "Autobiography of Death", "Kim Hyesoon"),
      b("OL24732105W", "Time Is a Mother", "Ocean Vuong", 14687197),
      b("OL105716W", "Dictee", "Theresa Hak Kyung Cha", 7009963),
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
      b("OL19668251W", "The Best We Could Do", "Thi Bui", 8781760),
      b("OL15845961W", "Wild Swans", "Jung Chang", 15608368),
      b("OL3927163W", "When Heaven and Earth Changed Places", "Le Ly Hayslip", 296498),
      b("OL5732697W", "First They Killed My Father", "Loung Ung", 12694191),
      b("OL1622940W", "America Is in the Heart", "Carlos Bulosan", 157070),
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
      b("OL46828294W", "In Praise of Shadows", "Jun’ichirō Tanizaki", 15419510),
      b("OL4087158W", "The Pillow Book", "Sei Shōnagon", 14842234),
      b("OL1388489W", "Essays in Idleness", "Kenkō", 144515),
    ],
  },
];

export const PER_SHELF = 11;

/** The same number gives the same shelves, so the server and the browser draw one page. */
export function frontShelves(visit: number) {
  const order = (b: ShelfBook) => {
    const n = Math.imul(seed(b.id) ^ Math.imul(visit + 1, 0x9e3779b1), 0x85ebca6b);
    return Math.imul(n ^ (n >>> 15), 0xc2b2ae35) >>> 0;
  };
  return SHELVES.map(({ name, books }) => ({
    name,
    books: [...books].sort((a, c) => order(a) - order(c)).slice(0, PER_SHELF),
  }));
}
