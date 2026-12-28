import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { FamilyFooter, FamilyHeader } from "@/components/family";
import { recommendBooks, type Book, type RecommendResult } from "@/lib/recommend.functions";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "dogear — a reading room that starts with your writing" },
      {
        name: "description",
        content:
          "Paste a writing sample. AI searches open book databases, picks three books and tells you why.",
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
  { id: "mirror", label: "mirror me", hint: "books that sound like you" },
  { id: "challenge", label: "challenge me", hint: "same feeling, different angle" },
  { id: "surprise", label: "surprise me", hint: "one close match, two you won’t expect" },
] as const;

const logUrl = (b: Book) => `/journal?${new URLSearchParams({ title: b.title, author: b.author })}`;
const workUrl = (b: Book) => `https://openlibrary.org/works/${b.id}`;
// Any steady number works. It only has to give a book the same color every time.
const hue = (id: string) => (Number(id.replace(/\D/g, "")) * 137) % 360;

// Our own cloth covers, not the real ones. White text stays readable on every hue at this lightness.
function Cover({ book }: { book: Book }) {
  return (
    <div className="d-cover" style={{ background: `oklch(0.47 0.12 ${hue(book.id)})` }}>
      <b>{book.title}</b>
      <span>{book.author}</span>
    </div>
  );
}

function Index() {
  const [text, setText] = useState("");
  const [mode, setMode] = useState<(typeof MODES)[number]["id"]>("mirror");
  const [exclude, setExclude] = useState<string[]>([]);
  const [saved, setSaved] = useState<Book[]>([]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<RecommendResult | null>(null);

  useEffect(() => {
    try {
      const kept: unknown = JSON.parse(localStorage.getItem("dogear-saved") || "[]");
      // The first version of dogear saved ids from its own list. Those books are gone.
      if (Array.isArray(kept)) setSaved(kept.filter((b) => b?.id && b.title && b.author));
    } catch {
      /* empty */
    }
  }, []);
  const isSaved = (id: string) => saved.some((b) => b.id === id);
  const toggleSave = (book: Book) => {
    const next = isSaved(book.id) ? saved.filter((b) => b.id !== book.id) : [...saved, book];
    setSaved(next);
    localStorage.setItem("dogear-saved", JSON.stringify(next));
  };
  const toggleExclude = (id: string) =>
    setExclude((e) => (e.includes(id) ? e.filter((x) => x !== id) : [...e, id].slice(-100)));

  async function submit() {
    setLoading(true);
    setResult(null);
    try {
      setResult(await recommendBooks({ data: { text, mode, exclude } }));
    } catch {
      setResult({
        ok: false,
        error: "That didn’t go through. Check your connection and try again.",
      });
    } finally {
      setLoading(false);
    }
  }

  const length = text.trim().length;

  return (
    <div className="fam">
      <FamilyHeader
        links={[
          { label: "Journal", href: "/journal" },
          { label: "The books", href: "#books", wide: true },
          { label: "Code", href: "https://github.com/sotextual/dogear", wide: true },
        ]}
      />
      <main>
        <form
          className="d-desk"
          id="order"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div className="d-sheet">
            <h1>Paste your writing. Get three books on a stick.</h1>
            <div className="d-write">
              <label htmlFor="sample">Your writing: notes app, drafts, unsent texts</label>
              <textarea
                id="sample"
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={6000}
                aria-describedby="sample-count"
                placeholder="ok so basically... (no one will see this. not even us.)"
              />
            </div>
            <p id="sample-count" className="f-small f-soft">
              {text.length} of 6000{length < 40 && ". 40 characters is enough to start."}
              {exclude.length > 0 &&
                ` ${exclude.length} book${exclude.length > 1 ? "s" : ""} ruled out.`}
            </p>
            <div className="f-row">
              <button type="submit" className="f-btn" disabled={loading || length < 40}>
                {loading ? "looking…" : "skewer three books"}
              </button>
              <button type="button" className="f-btn f-q" onClick={() => setText(SAMPLE)}>
                i’ve got nothing, give me a sample
              </button>
            </div>
            <p className="f-soft">
              no account. no feed. dogear reads your writing once, finds 3 books in open libraries,
              then forgets it.
            </p>
          </div>
          <fieldset className="d-tabs">
            <legend className="sr-only">Pick a mode</legend>
            {MODES.map((m) => (
              <label key={m.id} title={m.hint}>
                <input
                  type="radio"
                  name="mode"
                  value={m.id}
                  checked={mode === m.id}
                  onChange={() => setMode(m.id)}
                />
                {m.label}
              </label>
            ))}
          </fieldset>
          <picture className="d-rod">
            <source media="(max-width: 760px)" srcSet="/family/books.webp" />
            <img
              src="/family/skewer.webp"
              alt="Three cloth-bound books on a steel skewer in front of a pink satin curtain"
              width={900}
              height={1530}
            />
          </picture>
        </form>

        <section className="f-pad f-sec d-found">
          <div aria-live="polite">
            {loading && (
              <p className="f-lead">
                reading, then searching the open shelves. this takes a few seconds.
              </p>
            )}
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
              {result.picks.map(({ book: b, why }) => (
                <article key={b.id} className="d-book">
                  <Cover book={b} />
                  <div>
                    <h3>{b.title}</h3>
                    <p className="f-small f-soft">
                      {b.author}
                      {b.year && `, ${b.year}`}
                    </p>
                    <p>{why}</p>
                    <div className="f-row">
                      <a className="d-link" href={workUrl(b)}>
                        {b.free ? "read it free" : "see it on Open Library"}
                      </a>
                      <button type="button" className="d-link" onClick={() => toggleSave(b)}>
                        {isSaved(b.id) ? "saved, tap to remove" : "save"}
                      </button>
                      <a className="d-link" href={logUrl(b)}>
                        log it
                      </a>
                      <button type="button" className="d-link" onClick={() => toggleExclude(b.id)}>
                        {exclude.includes(b.id) ? "allow it again" : "not for me"}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {saved.length > 0 && (
          <section className="f-pad f-sec">
            <h2>Your saved books</h2>
            <p className="f-small f-soft">Kept on this device only.</p>
            <ul className="f-row">
              {saved.map((b) => (
                <li key={b.id}>
                  <a href={workUrl(b)} aria-label={`${b.title} on Open Library`}>
                    <Cover book={b} />
                  </a>
                  <a
                    className="d-link"
                    href={logUrl(b)}
                    aria-label={`Log ${b.title} in your journal`}
                  >
                    log it
                  </a>{" "}
                  <button
                    type="button"
                    className="d-link"
                    onClick={() => toggleSave(b)}
                    aria-label={`Remove ${b.title}`}
                  >
                    remove
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="f-pad f-sec">
          <h2>Finished one? Log it.</h2>
          <p className="f-lead">
            The journal keeps what you read next to what you write, and shows which themes grow and
            fade over time. It stays in your browser.
          </p>
          <div className="f-row">
            <a className="f-btn f-q" href="/journal">
              Open the journal
            </a>
          </div>
        </section>

        <section className="f-pad f-sec" id="books">
          <h2>Where the books come from</h2>
          <p className="f-lead">
            Every order searches <a href="https://openlibrary.org">Open Library</a>, a free catalog
            of millions of books that anyone can edit. It also looks for classics that{" "}
            <a href="https://www.gutenberg.org">Project Gutenberg</a> gives away. No sponsored slots
            and no hand-picked list.
          </p>
          <p>
            An AI model reads your writing through Vercel, which only sends it to providers that
            don’t train on it. The catalog gets a few subject words, such as “grief” or “city life”.
            dogear never saves your writing. The covers are our own, and the photo is a 3D render.
          </p>
        </section>
      </main>
      <FamilyFooter />
    </div>
  );
}
