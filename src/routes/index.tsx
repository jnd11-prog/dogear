import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { FamilyFooter, FamilyHeader, FamilyPhoto } from "@/components/family";
import { BOOKS, bookById, type Book } from "@/lib/books";
import { recommendBooks, type RecommendResult } from "@/lib/recommend.functions";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "dogear — a reading room that starts with your writing" },
      {
        name: "description",
        content:
          "Paste a writing sample. AI picks three books from a hand-curated shelf and tells you why.",
      },
      { property: "og:title", content: "dogear — a reading room that starts with your writing" },
      {
        property: "og:description",
        content: "Three books chosen from your writing, not your shopping history.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const SAMPLE =
  "My father kept every receipt in a shoebox under the stairs. After he died I sat on the cold floor sorting them — hardware stores, a diner I never knew he went to, a florist in March of a year my mother says nothing happened. I keep thinking there is a sentence hidden in the totals.";

const MODES = [
  {
    id: "mirror",
    label: "mirror me",
    sauce: "sweet sauce",
    hint: "books na kamukha mo",
    en: "books that look like you",
  },
  {
    id: "challenge",
    label: "challenge me",
    sauce: "spicy",
    hint: "same hugot, ibang angle",
    en: "same deep feeling, different angle",
  },
  {
    id: "surprise",
    label: "surprise me",
    sauce: "mystery suka",
    hint: "trust the process",
    en: "no notes, just vibes",
  },
] as const;

const GENRES = ["All", "Literary", "Speculative", "Nonfiction", "Poetry", "Classic"] as const;

function Heading({ title, en, id }: { title: string; en: string; id?: string }) {
  return (
    <h2 id={id}>
      {title} <span className="d-en">{en}</span>
    </h2>
  );
}

const CHAT = [
  { who: "kuya 🍢", text: "uy anak. ano gusto mo?", en: "hey kid. what do you want?" },
  { who: "you", text: "idk i just finished a book and now no book will compare", en: "" },
  {
    who: "kuya 🍢",
    text: "ay. hindi kita i-a-algorithm. ipakita mo lang sinusulat mo.",
    en: "oh. i won't algorithm you. just show me what you write.",
  },
  { who: "you", text: "like my notes app?? the 2am ones??", en: "" },
  {
    who: "kuya 🍢",
    text: "lalo na yung 2am. tapos tutusukin ko ng 3 libro para sa'yo.",
    en: "especially the 2am ones. then i'll skewer 3 books for you.",
  },
  { who: "you", text: "ok", en: "" },
];

// Our own cloth covers, not the real ones. White text stays readable on every hue at this lightness.
function Cover({ book }: { book: Book }) {
  return (
    <div className="d-cover" style={{ background: `oklch(0.47 0.12 ${book.hue})` }}>
      <b>{book.title}</b>
      <span>{book.author}</span>
    </div>
  );
}

function Index() {
  const [text, setText] = useState("");
  const [mode, setMode] = useState<(typeof MODES)[number]["id"]>("mirror");
  const [exclude, setExclude] = useState<string[]>([]);
  const [saved, setSaved] = useState<string[]>([]);
  const [genre, setGenre] = useState<(typeof GENRES)[number]>("All");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<RecommendResult | null>(null);

  useEffect(() => {
    try {
      setSaved(JSON.parse(localStorage.getItem("dogear-saved") || "[]"));
    } catch {
      /* empty */
    }
  }, []);
  const toggleSave = (id: string) => {
    const next = saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id];
    setSaved(next);
    localStorage.setItem("dogear-saved", JSON.stringify(next));
  };
  const toggleExclude = (id: string) =>
    setExclude((e) => (e.includes(id) ? e.filter((x) => x !== id) : [...e, id]));

  async function submit() {
    setLoading(true);
    setResult(null);
    try {
      setResult(await recommendBooks({ data: { text, mode, exclude } }));
    } catch {
      setResult({ ok: false, error: "kulang pa. write at least a few sentences (40+ chars)." });
    } finally {
      setLoading(false);
    }
  }

  const shelf = BOOKS.filter((b) => genre === "All" || b.genre === genre);

  const length = text.trim().length;

  return (
    <div className="fam">
      <FamilyHeader
        links={[
          { label: "Order", href: "#order" },
          { label: "The cart", href: "#cart" },
          { label: "Code", href: "https://github.com/sotextual/dogear", wide: true },
        ]}
      />
      <main>
        <FamilyPhoto
          src="/family/books.webp"
          alt="Cloth-bound books with folded page corners, held together on a wooden skewer"
        />

        <section className="f-pad f-say">
          <h1>Paste your writing. Get three books on a stick.</h1>
          <div className="f-do">
            <p className="f-lead">
              no account. no feed. no “because you watched”. dogear reads your writing once, picks 3
              books off kuya’s cart, then forgets it.
            </p>
            <a className="f-btn" href="#order">
              Order three books
            </a>
          </div>
        </section>

        <section className="f-pad f-sec">
          <h2>11:47pm, outside the 7-Eleven in Escolta</h2>
          <ul className="d-chat">
            {CHAT.map((c, i) => (
              <li key={i} className={c.who === "you" ? "d-you" : undefined}>
                <b>{c.who}</b>
                {c.text}
                {c.en && <span className="d-en">{c.en}</span>}
              </li>
            ))}
          </ul>
        </section>

        <section className="f-pad f-sec" id="order">
          <Heading title="ang order" en="the order" />
          <form
            className="d-order"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <div className="f-field">
              <label htmlFor="sample">Your writing: notes app, drafts, unsent texts</label>
              <textarea
                id="sample"
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={10}
                maxLength={6000}
                aria-describedby="sample-count"
                placeholder="ok so basically... (no one will see this. not even us.)"
              />
              <p id="sample-count" className="f-small f-soft">
                {text.length} of 6000{length < 40 && ". 40 characters is enough to start."}
              </p>
              <div className="f-row">
                <button type="button" className="f-btn f-q" onClick={() => setText(SAMPLE)}>
                  wala akong maisip, give me a sample
                </button>
              </div>
            </div>
            <div className="f-field">
              <fieldset className="f-choice d-modes">
                <legend className="sr-only">Pick your sauce</legend>
                {MODES.map((m) => (
                  <label key={m.id}>
                    <input
                      type="radio"
                      name="mode"
                      value={m.id}
                      checked={mode === m.id}
                      onChange={() => setMode(m.id)}
                    />
                    <span>
                      {m.label}: {m.sauce}
                    </span>
                    <span className="d-en">
                      {m.hint} ({m.en})
                    </span>
                  </label>
                ))}
              </fieldset>
              <div className="f-row">
                <button type="submit" className="f-btn" disabled={loading || length < 40}>
                  {loading ? "frying…" : "tusukin na (skewer it)"}
                </button>
                {exclude.length > 0 && (
                  <span className="f-small f-soft">
                    {exclude.length} book{exclude.length > 1 ? "s" : ""} na-ban (banned)
                  </span>
                )}
              </div>
            </div>
          </form>

          <div aria-live="polite">
            {loading && <p className="f-lead">nagpi-prito pa… (still frying)</p>}
            {result && !result.ok && <p className="f-bad">{result.error}</p>}
            {result?.ok && (
              <div className="f-ans">
                <h2>“{result.voice}”</h2>
                <p>{result.themes.join(", ")}</p>
              </div>
            )}
          </div>
          {result?.ok && (
            <div className="d-grid">
              {result.picks.map((p) => {
                const b = bookById(p.id);
                if (!b) return null;
                return (
                  <article key={p.id} className="d-book">
                    <Cover book={b} />
                    <div>
                      <h3>{b.title}</h3>
                      <p className="f-small f-soft">
                        {b.author}, {b.year}
                      </p>
                      <p>
                        <b>bakit? (why)</b> {p.why}
                      </p>
                      <div className="f-row">
                        <button type="button" className="d-link" onClick={() => toggleSave(b.id)}>
                          {saved.includes(b.id) ? "saved, tap to remove" : "save"}
                        </button>
                        <button
                          type="button"
                          className="d-link"
                          onClick={() => toggleExclude(b.id)}
                        >
                          {exclude.includes(b.id) ? "unban" : "ick, next (not my vibe)"}
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {saved.length > 0 && (
          <section className="f-pad f-sec">
            <Heading title="ur baon" en="your packed snacks, saved on this device only" />
            <ul className="f-row">
              {saved.map((id) => {
                const b = bookById(id);
                return (
                  b && (
                    <li key={id}>
                      <Cover book={b} />
                      <button
                        type="button"
                        className="d-link"
                        onClick={() => toggleSave(id)}
                        aria-label={`Remove ${b.title}`}
                      >
                        remove
                      </button>
                    </li>
                  )
                );
              })}
            </ul>
          </section>
        )}

        <section className="f-pad f-sec" id="cart">
          <h2>The cart</h2>
          <p className="f-lead">
            20 books kuya actually read. no sponsored slots. no bestseller list. just vibes and
            receipts.
          </p>
          <fieldset className="f-choice">
            <legend className="sr-only">Genre</legend>
            {GENRES.map((g) => (
              <label key={g}>
                <input
                  type="radio"
                  name="genre"
                  value={g}
                  checked={genre === g}
                  onChange={() => setGenre(g)}
                />
                {g}
              </label>
            ))}
          </fieldset>
          <div className="d-grid">
            {shelf.map((b) => (
              <article key={b.id} className={`d-book ${exclude.includes(b.id) ? "d-banned" : ""}`}>
                <Cover book={b} />
                <div>
                  <h3>{b.title}</h3>
                  <p className="f-small f-soft">{b.author}</p>
                  <p>{b.blurb}</p>
                  <div className="f-row">
                    <button type="button" className="d-link" onClick={() => toggleSave(b.id)}>
                      {saved.includes(b.id) ? "saved, tap to remove" : "save"}
                    </button>
                    <button type="button" className="d-link" onClick={() => toggleExclude(b.id)}>
                      {exclude.includes(b.id) ? "unban" : "ban"}
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="f-pad f-sec">
          <Heading title="hayup, i can’t stop reading" en="damn, i can’t stop reading" />
          <p className="f-lead">
            kuya closes the cart. your writing is already gone. the books stay. covers are fan-made,
            not the real ones, and the photo is a 3D render.
          </p>
        </section>
      </main>
      <FamilyFooter />
    </div>
  );
}
