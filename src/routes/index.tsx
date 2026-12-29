import { createFileRoute } from "@tanstack/react-router";
import { useDeferredValue, useEffect, useState } from "react";
import { Care, CloseRead } from "@/components/close-read";
import { AiAsk, useAiAsk } from "@/components/ai-ask";
import { AppNav } from "@/components/app-nav";
import { FamilyFooter } from "@/components/family";
import { WordSheet } from "@/components/word-sheet";
import { Cover, Shelf } from "@/components/library";
import { readClosely, type CloseReadResult } from "@/lib/close-read.functions";
import { findCovers } from "@/lib/find-book";
import { frontShelves } from "@/lib/front-shelves";
import { recommendBooks, type Book, type RecommendResult } from "@/lib/recommend.functions";

export const Route = createFileRoute("/")({
  // Drawn once per visit and shared with the browser, so both render the same shelves.
  loader: () => ({ visit: Math.floor(Math.random() * 1e6) }),
  head: () => ({
    meta: [
      { title: "dogear: a reading room that starts with your writing" },
      {
        name: "description",
        content:
          "Paste a writing sample. AI searches open book databases, picks three books and tells you why.",
      },
      { property: "og:title", content: "dogear: a reading room that starts with your writing" },
      {
        property: "og:description",
        content: "Paste your writing and get three real books, with a reason for each.",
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

const logUrl = (b: Book) =>
  `/journal?${new URLSearchParams({ title: b.title, author: b.author, ...(b.cover ? { cover: String(b.cover) } : {}) })}`;
const workUrl = (b: { id: string }) => `https://openlibrary.org/works/${b.id}`;

/** Books dogear has already shown in this browser, newest last, so it doesn't repeat itself. */
const SHOWN_KEY = "dogear-shown";
const MAX_SHOWN = 60;
function shownBefore(): string[] {
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(SHOWN_KEY) || "[]");
    return Array.isArray(kept) ? kept.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}
function remember(ids: string[]) {
  try {
    const next = [...new Set([...shownBefore(), ...ids])].slice(-MAX_SHOWN);
    localStorage.setItem(SHOWN_KEY, JSON.stringify(next));
  } catch {
    /* storage is off, so a book may come up twice */
  }
}

function Index() {
  const { visit } = Route.useLoaderData();
  const [text, setText] = useState("");
  const [mode, setMode] = useState<(typeof MODES)[number]["id"]>("mirror");
  const [exclude, setExclude] = useState<string[]>([]);
  const [saved, setSaved] = useState<Book[]>([]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<RecommendResult | null>(null);
  // The text goes with its reading, because the highlights are positions in it.
  const [close, setClose] = useState<{ text: string; result: CloseReadResult | null } | null>(null);

  useEffect(() => {
    try {
      const kept: unknown = JSON.parse(localStorage.getItem("dogear-saved") || "[]");
      // The first version of dogear saved ids from its own list. Those books are gone.
      const books: Book[] = Array.isArray(kept)
        ? kept.filter((b) => b?.id && b.title && b.author)
        : [];
      setSaved(books);
      // Books saved before dogear had covers.
      const bare = books.filter((b) => b.cover === undefined && /^OL\d+W$/.test(b.id));
      if (bare.length)
        findCovers(bare.map((b) => b.id))
          .then((covers) =>
            setSaved((now) => {
              const next = now.map((b) =>
                b.cover === undefined ? { ...b, cover: covers.get(b.id) ?? null } : b,
              );
              localStorage.setItem("dogear-saved", JSON.stringify(next));
              return next;
            }),
          )
          .catch(() => {
            /* they keep their cloth covers until next time */
          });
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

  const asking = useAiAsk();
  async function submit() {
    const sent = text.trim();
    const lost = "That didn’t go through. Check your connection and try again.";
    setLoading(true);
    setResult(null);
    setClose({ text: sent, result: null });
    // Two separate requests, so one can fail and the other still shows up.
    await Promise.all([
      readClosely({ data: { text: sent } })
        .catch((): CloseReadResult => ({ ok: false, error: lost }))
        .then((r) => setClose({ text: sent, result: r })),
      recommendBooks({
        data: {
          text: sent,
          mode,
          exclude: [...new Set([...exclude, ...shownBefore().reverse()])].slice(0, 100),
        },
      })
        .catch((): RecommendResult => ({ ok: false, error: lost }))
        .then((r) => {
          if (r.ok) remember(r.picks.map((p) => p.book.id));
          setResult(r);
        }),
    ]);
    setLoading(false);
  }

  const length = text.trim().length;
  const [peek, setPeek] = useState(false);
  // Typing stays quick on a long piece, because the stickers may lag a moment behind.
  const shown = useDeferredValue(text.trim() ? text : SAMPLE);
  const reading = close?.result?.ok ? close.result.reading : null;
  // Books wait for the reading, so the page doesn’t jump and nobody in danger is handed a book list.
  const books = close?.result && !reading?.care && result?.ok ? result : null;

  return (
    <div className="fam">
      <AppNav />
      <main>
        <form
          className="d-desk"
          id="order"
          onSubmit={(e) => {
            e.preventDefault();
            asking.ask(() => void submit());
          }}
        >
          <div className="d-sheet">
            <h1>Paste your writing. Get a close read and three books.</h1>
            <div className="d-write">
              <label htmlFor="sample">Your writing: notes, drafts, texts</label>
              <textarea
                id="sample"
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  // The question was about the text as it was.
                  asking.no();
                }}
                maxLength={6000}
                aria-describedby="sample-count"
                placeholder="ok so basically... (we never save this.)"
              />
            </div>
            <p id="sample-count" className="f-small f-soft">
              {text.length} of 6000{length < 40 && ". 40 characters is enough to start."}
              {exclude.length > 0 &&
                ` ${exclude.length} book${exclude.length > 1 ? "s" : ""} ruled out.`}
            </p>
            <fieldset className="d-tabs">
              <legend>Which books?</legend>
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
            <div className="d-go">
              <button type="submit" className="d-dot" disabled={loading || length < 40}>
                {loading ? "reading…" : "read it"}
              </button>
              <button
                type="button"
                className="d-link"
                onClick={() => {
                  setText(SAMPLE);
                  asking.no();
                }}
              >
                i’ve got nothing, give me a sample
              </button>
            </div>
            <AiAsk asking={asking} no="Not now" />
            <p className="f-soft">
              dogear reads your writing closely, marks the patterns, finds 3 books in open
              libraries, then forgets it.
            </p>
          </div>
          <div className="d-mine">
            <WordSheet text={shown} className={peek ? "w-peek" : ""} />
            <p className="f-small">
              {text.trim()
                ? "Your words as stickers. The same word gets the same sticker."
                : "A sample, as stickers. Start typing and it becomes yours."}{" "}
              <button
                type="button"
                className="d-link"
                aria-pressed={peek}
                onClick={() => setPeek((p) => !p)}
              >
                {peek ? "back to stickers" : "peek at the words"}
              </button>
            </p>
          </div>
        </form>

        <section className="f-pad d-case" aria-label="Some books dogear could find">
          {frontShelves(visit).map((s) => (
            <Shelf key={s.name} name={s.name}>
              {s.books.map((b) => (
                <li key={b.id}>
                  <a href={workUrl(b)} aria-label={`${b.title} by ${b.author}, on Open Library`}>
                    <Cover book={b} />
                  </a>
                </li>
              ))}
            </Shelf>
          ))}
        </section>

        <section className="f-pad f-sec d-found" id="reading">
          <div aria-live="polite">
            {close && !close.result && (
              <p className="f-lead">reading it closely, pencil out. this takes a few moments.</p>
            )}
            {close?.result && !close.result.ok && <p className="f-bad">{close.result.error}</p>}
          </div>
          {close && reading && !reading.care && <CloseRead text={close.text} reading={reading} />}
          {reading?.care && <Care />}
          <div aria-live="polite">
            {loading && !result && <p className="f-lead">searching the open shelves for books.</p>}
            {result && !result.ok && <p className="f-bad">{result.error}</p>}
          </div>
          {books && (
            <div className="d-grid">
              <div>
                <h2>Three books that sit near it</h2>
                {books.voice && <p>{books.voice}</p>}
                <p className="f-small f-soft">
                  Reading trend lens: {books.trend.label} ·{" "}
                  <a href="https://whatsanu.substack.com/">What's Anu Trend Radar #22</a>
                </p>
              </div>
              {books.picks.map(({ book: b, why }) => (
                <article key={b.id} className="d-book">
                  <Cover book={b} large />
                  <div>
                    <div>
                      <h3>{b.title}</h3>
                      <p className="f-small f-soft">
                        {b.author}
                        {b.year && `, ${b.year}`}
                      </p>
                    </div>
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
            <ul className="d-saved">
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
            of millions of books that anyone can edit. Each search draws a country from East Asia,
            Southeast Asia, the West and the rest of the world, then looks for writers from there
            and books set there. We don’t sell slots or keep a hand-picked list.
          </p>
          <p>
            An AI model reads your writing through Vercel, which only sends it to providers that
            don’t train on it. The catalog gets a few subject words, such as “grief” or “city life”,
            the countries it drew, and the names of published writers the AI thinks of. It also gets
            one cleaned subject from a current reading trend in{" "}
            <a href="https://whatsanu.substack.com/">What's Anu Trend Radar #22</a>, chosen as a
            secondary lens. dogear never saves your writing. Your browser remembers the last 60
            books it showed you, so they don’t come round again.
          </p>
          <p>
            The covers are real and load from Open Library, so it can tell which ones your browser
            asked for. A book without a cover there gets one made from its title. The bookcase at
            the top changes each visit and is only for show, and your picks come from the full
            catalog.
          </p>
        </section>
      </main>
      <FamilyFooter />
    </div>
  );
}
