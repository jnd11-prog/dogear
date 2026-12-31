import { Await, createFileRoute } from "@tanstack/react-router";
import { useDeferredValue, useEffect, useState } from "react";
import { Care, CloseRead } from "@/components/close-read";
import { AiAsk, useAiAsk } from "@/components/ai-ask";
import { AppNav } from "@/components/app-nav";
import { FamilyFooter } from "@/components/family";
import { WordSheet } from "@/components/word-sheet";
import { Cover } from "@/components/library";
import { Counts, Covers, Entry, Head, Icon, themeHref } from "@/components/social";
import { readClosely, type CloseReadResult } from "@/lib/close-read.functions";
import { findCovers } from "@/lib/find-book";
import { frontShelves } from "@/lib/front-shelves";
import { getFront } from "@/lib/social/social.functions";
import { recommendBooks, type Book, type RecommendResult } from "@/lib/recommend.functions";
import { MAX_CHARS, MAX_EXCLUDE, MIN_CHARS } from "../../shared/limits.mjs";

export const Route = createFileRoute("/")({
  // Drawn once per visit and shared with the browser, so both render the same shelves.
  loader: () => ({
    visit: Math.floor(Math.random() * 1e6),
    // Not waited for: the page opens at once, and readers' shelves arrive further down.
    front: getFront().catch(() => null),
  }),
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

/** What dogear is for, each as a way in. */
const LETS = [
  ["/log", "M12 5v14M5 12h14", "Log every book and article you read, with today’s date filled in"],
  [
    "/u/example",
    "M4 6h10M4 12h16M4 18h7",
    "Tap what it was about and how it left you, with no stars to agonize over",
  ],
  [
    "/feed",
    "M9 5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM2.5 20c0-3.5 2.8-5.5 6.5-5.5s6.5 2 6.5 5.5M15.5 5.3a3.5 3.5 0 0 1 0 6.5M18 14.8c2.2.7 3.5 2.5 3.5 5.2",
    "See what friends are reading, and borrow the books they’d pass on",
  ],
  ["/reads", "M5 4h4v16H5zM11 4h4v16h-4zM17 5l3-.6 2 15-3 .6z", "Browse great reads by theme"],
  [
    "/journal",
    "M6 4h12v16H6zM9.5 4v16M13 9h2.5",
    "Keep a private journal and watch your themes change",
  ],
  ["/import", "M12 4v11M7 10.5l5 5 5-5M4 20h16", "Bring your books over from Goodreads"],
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
  const { visit, front } = Route.useLoaderData();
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
    setExclude((e) =>
      e.includes(id) ? e.filter((x) => x !== id) : [...e, id].slice(-MAX_EXCLUDE),
    );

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
          exclude: [...new Set([...exclude, ...shownBefore().reverse()])].slice(0, MAX_EXCLUDE),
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

  // Three from each shelf, so a visit shows some of everything.
  const some = frontShelves(visit).flatMap((s) => s.books.filter((b) => b.cover).slice(0, 3));
  const length = text.trim().length;
  // Set when someone presses the button before there's enough to read.
  const [short, setShort] = useState(false);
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
          className="d-hero"
          id="order"
          onSubmit={(e) => {
            e.preventDefault();
            if (length < MIN_CHARS) {
              setShort(true);
              document.getElementById("sample")?.focus();
              return;
            }
            asking.ask(() => void submit());
          }}
        >
          {/* Your own words are the picture at the top. */}
          <div className="d-still">
            <WordSheet text={shown} className={peek ? "w-peek" : ""} />
          </div>
          <h1>
            Paste something you wrote. <br />
            Get three books that fit it. <br />
            Keep everything you read.
          </h1>
          <div className="d-write">
            <label htmlFor="sample" className="sr-only">
              Your writing: notes, drafts, texts
            </label>
            <textarea
              id="sample"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                // The question was about the text as it was.
                asking.no();
              }}
              maxLength={MAX_CHARS}
              aria-describedby="sample-count"
              placeholder="ok so basically... (we never save this.)"
            />
            <p
              id="sample-count"
              className={`f-small ${short && length < MIN_CHARS ? "f-bad" : "f-soft"}`}
              role={short ? "status" : undefined}
            >
              {text.length} of {MAX_CHARS}
              {length < MIN_CHARS && `. ${MIN_CHARS} characters is enough to start.`}
              {exclude.length > 0 &&
                ` ${exclude.length} book${exclude.length > 1 ? "s" : ""} ruled out.`}
            </p>
            <fieldset className="d-modes">
              <legend className="sr-only">Which books?</legend>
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
            <button type="submit" className="f-btn d-send" disabled={loading}>
              {loading ? "Reading…" : "Find my three books"}
            </button>
            <AiAsk asking={asking} no="Not now" />
            <p className="f-small f-soft">
              <button
                type="button"
                className="d-link"
                onClick={() => {
                  setText(SAMPLE);
                  asking.no();
                }}
              >
                Try it with a sample
              </button>
              <button
                type="button"
                className="d-link"
                aria-pressed={peek}
                onClick={() => setPeek((p) => !p)}
              >
                {peek ? "Back to stickers" : "Read the picture"}
              </button>
              <a className="d-link" href="/me">
                Start a shelf
              </a>
            </p>
          </div>
        </form>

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

        <section className="f-pad f-sec d-row" aria-label="Some books dogear could find">
          <ul className="s-covers">
            {some.map((b) => (
              <li key={b.id}>
                <a href={workUrl(b)} aria-label={`${b.title} by ${b.author}, on Open Library`}>
                  <Cover book={b} />
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section className="f-pad f-sec">
          <Head>Dogear lets you</Head>
          <ul className="d-lets">
            {LETS.map(([href, icon, words]) => (
              <li key={href}>
                <a href={href}>
                  <Icon d={icon} />
                  {words}
                </a>
              </li>
            ))}
          </ul>
        </section>

        <Await promise={front} fallback={null}>
          {(v) =>
            v?.data ? (
              <>
                {v.data.popular.length > 0 && (
                  <section className="f-pad f-sec">
                    <Head href="/reads">Readers would pass these on</Head>
                    <Covers
                      works={v.data.popular}
                      under={(w) => <Counts readers={w.readers} passOn={w.passOn} />}
                    />
                  </section>
                )}
                {v.data.reviews.length > 0 && (
                  <section className="f-pad f-sec d-new">
                    <div>
                      <Head href="/feed">Just logged</Head>
                      <ul className="s-list">
                        {v.data.reviews.map((e) => (
                          <Entry key={e.id} entry={e} viewer={v} />
                        ))}
                      </ul>
                    </div>
                    {v.data.themes.length > 0 && (
                      <div>
                        <Head href="/reads">Themes</Head>
                        <ul className="d-themes">
                          {v.data.themes.map((t) => (
                            <li key={t.name}>
                              <a href={themeHref(t.name)}>
                                {t.name} <span className="f-soft">{t.n}</span>
                              </a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </section>
                )}
              </>
            ) : null
          }
        </Await>

        {saved.length > 0 && (
          <section className="f-pad f-sec">
            <Head>Your saved books</Head>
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

        <section className="f-pad f-sec d-about" id="books">
          <Head>Where the books come from</Head>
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
            asked for. A book without a cover there gets one made from its title. The row of covers
            changes each visit and is only for show, and your picks come from the full catalog.
          </p>
        </section>
      </main>
      <FamilyFooter />
    </div>
  );
}
