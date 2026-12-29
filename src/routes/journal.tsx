import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { FamilyFooter, FamilyHeader } from "@/components/family";
import { Cover, Spine } from "@/components/library";
import { height } from "@/lib/on-shelf";
import { ThemeChart } from "@/components/theme-chart";
import {
  STORAGE_KEY,
  fromFile,
  insights,
  localDay,
  merge,
  sortEntries,
  themeCounts,
  toFile,
  type Entry,
  type Insights,
} from "@/lib/journal";
import { exampleEntries } from "@/lib/journal-example";
import { FindWork } from "@/components/find-work";
import { findCover } from "@/lib/find-book";
import { FEELING_WORDS, promptFor, startWith, withoutStarter } from "@/lib/journal-prompts";
import { findThemes } from "@/lib/themes.functions";
import { cleanName } from "../../shared/themes.mjs";
import "../journal.css";

export const Route = createFileRoute("/journal")({
  // ?title=…&author=… starts a "read" entry, so a pick on the front page can link here.
  // The router reads a title like 1984 as a number.
  validateSearch: (
    s: Record<string, unknown>,
  ): { title?: string; author?: string; cover?: number } => ({
    ...(s["title"] ? { title: String(s["title"]).slice(0, 300) } : {}),
    ...(s["author"] ? { author: String(s["author"]).slice(0, 200) } : {}),
    ...(Number.isInteger(s["cover"]) && Number(s["cover"]) > 0
      ? { cover: Number(s["cover"]) }
      : {}),
  }),
  head: () => ({
    meta: [
      { title: "dogear journal: what you read and write, over time" },
      {
        name: "description",
        content:
          "Log what you read and what you write. Dogear finds the themes and shows how they change. The journal stays in your browser.",
      },
    ],
  }),
  component: Journal,
});

const MIN_TEXT = 40;
const FEELINGS = [
  { id: "loved", label: "Loved it" },
  { id: "fine", label: "It was fine" },
  { id: "no", label: "Not for me" },
] as const;

const niceDate = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

const blank = (kind: Entry["kind"]) => ({
  kind,
  date: localDay(),
  title: "",
  author: "",
  text: "",
  feeling: null as Entry["feeling"],
  cover: null as number | null,
});

function Says({ found }: { found: Insights }) {
  const { need, rising, fading, unread, loves } = found;
  const waiting = need.recent + need.earlier > 0;
  if (!waiting && !rising.length && !fading.length && !unread.length && !loves.length)
    return <p className="f-lead">Your themes have stayed about the same over the last 90 days.</p>;
  return (
    <>
      <ul className="j-says">
        {rising.map((c) => (
          <li key={`up-${c.theme}`}>
            <h3>More {c.theme} lately</h3>
            <p>
              It's in {c.now.hits} of your {c.now.of} entries from the last 90 days. Before that it
              was in {c.before.hits} of {c.before.of}.
            </p>
          </li>
        ))}
        {fading.map((c) => (
          <li key={`down-${c.theme}`}>
            <h3>Less {c.theme} than before</h3>
            <p>
              It was in {c.before.hits} of your {c.before.of} older entries. In the last 90 days
              it's in {c.now.hits} of {c.now.of}.
            </p>
          </li>
        ))}
        {unread.map((u) => (
          <li key={`gap-${u.theme}`}>
            <h3>You write about {u.theme} but haven't logged a book about it</h3>
            <p>
              It's in {u.times} pieces of your writing. <a href="/#order">Find a book for it</a>
            </p>
          </li>
        ))}
        {loves.map((l) => (
          <li key={`love-${l.theme}`}>
            <h3>Books about {l.theme} work for you</h3>
            <p>
              You loved {l.loved} of the {l.of} you rated.
            </p>
          </li>
        ))}
      </ul>
      {waiting && (
        <p className="f-lead">
          To compare, dogear needs three entries with themes from the last 90 days and three older
          ones. You still need{" "}
          {[need.recent && `${need.recent} recent`, need.earlier && `${need.earlier} older`]
            .filter(Boolean)
            .join(" and ")}
          . You can log old entries with their real dates.
        </p>
      )}
    </>
  );
}

function Journal() {
  const search = Route.useSearch();
  const [mine, setMine] = useState<Entry[]>([]);
  const [ready, setReady] = useState(false);
  const [locked, setLocked] = useState(false);
  const [example, setExample] = useState<Entry[] | null>(null);
  const [form, setForm] = useState(() => blank("read"));
  // How the book gets in: the search box, the book it found, or typed by hand.
  const [via, setVia] = useState<"search" | "found" | "hand">("search");
  const [dated, setDated] = useState(false);
  const [turn, setTurn] = useState(0);
  const textBox = useRef<HTMLTextAreaElement>(null);
  const [covering, setCovering] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [status, setStatus] = useState("");
  const [undo, setUndo] = useState<Entry | null>(null);
  const file = useRef<HTMLInputElement>(null);
  // The latest list, for updates that land after a slow request.
  const latest = useRef<Entry[]>([]);

  useEffect(() => {
    const load = () => {
      let raw: string | null = null;
      try {
        raw = localStorage.getItem(STORAGE_KEY);
      } catch {
        /* storage is off; the journal still works until the tab closes */
      }
      const saved = raw === null ? [] : fromFile(raw);
      // Never write over something we can't read: it may be the only copy.
      setLocked(saved === null);
      latest.current = saved ?? [];
      setMine(latest.current);
    };
    load();
    setReady(true);
    setTurn(Math.floor(Math.random() * 100));
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY || e.key === null) load();
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  useEffect(() => {
    if (!search.title) return;
    setVia("found");
    setForm({
      ...blank("read"),
      title: search.title,
      author: search.author ?? "",
      cover: search.cover ?? null,
    });
  }, [search.title, search.author, search.cover]);

  function save(next: Entry[]) {
    latest.current = sortEntries(next);
    setMine(latest.current);
    try {
      localStorage.setItem(STORAGE_KEY, toFile(latest.current));
      return true;
    } catch {
      setStatus("Your browser didn't save that. Export your journal before you close this tab.");
      return false;
    }
  }
  const change = (id: string, edit: (e: Entry) => Entry) =>
    save(latest.current.map((e) => (e.id === id ? edit(e) : e)));

  async function readThemes(entry: Entry) {
    const say = (text: string) => setNotes((n) => ({ ...n, [entry.id]: text }));
    setBusy(entry.id);
    say("");
    try {
      const known = themeCounts(latest.current)
        .slice(0, 40)
        .map((t) => t.name);
      const r = await findThemes({ data: { text: entry.text, known } });
      if (!r.ok) say(r.error);
      else if (!r.themes.length)
        say("Dogear couldn't find a clear theme in this one. You can add your own.");
      else
        change(entry.id, (e) => ({
          ...e,
          themes: [
            ...e.themes,
            ...r.themes.filter((t) => !e.themes.some((x) => x.name === t.name)),
          ].slice(0, 12),
        }));
    } catch {
      say("Dogear couldn't read this one just now. Your entry is saved, so you can try again.");
    } finally {
      setBusy(null);
    }
  }

  function add() {
    const { cover, ...fields } = form;
    const entry: Entry = {
      ...fields,
      ...(cover && form.kind === "read" ? { cover } : {}),
      title: form.title.trim(),
      author: form.kind === "read" ? form.author.trim() : "",
      text: withoutStarter(form.text),
      // Read the clock now, in case the page has been open since yesterday.
      date: dated ? form.date : localDay(),
      feeling: form.kind === "read" ? form.feeling : null,
      id: crypto.randomUUID(),
      themes: [],
    };
    if (save([...latest.current, entry])) setStatus("Saved in this browser.");
    setUndo(null);
    setForm(blank(form.kind));
    setVia("search");
    setDated(false);
    setTurn((n) => n + 1);
    if (entry.text.length >= MIN_TEXT) void readThemes(entry);
  }

  async function addCovers() {
    setCovering(true);
    setStatus("");
    let added = 0;
    let failed = false;
    for (const e of bare) {
      try {
        const cover = await findCover(e.title, e.author);
        if (!cover) continue;
        change(e.id, (x) => ({ ...x, cover }));
        added++;
      } catch {
        failed = true;
        break;
      }
    }
    setCovering(false);
    setStatus(
      failed
        ? "Open Library isn't answering. Try again in a minute."
        : `Found ${added} of ${bare.length} ${bare.length === 1 ? "cover" : "covers"}.`,
    );
  }

  function exportFile() {
    const url = URL.createObjectURL(new Blob([toFile(mine)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `dogear-journal-${localDay()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function importFile(f: File) {
    const incoming = fromFile(await f.text());
    if (!incoming)
      return setStatus("That file isn't a dogear journal, so your entries are unchanged.");
    const before = latest.current.length;
    if (save(merge(latest.current, incoming))) {
      const added = latest.current.length - before;
      setStatus(`Added ${added} ${added === 1 ? "entry" : "entries"}.`);
    }
  }

  const entries = example ?? mine;
  const found = useMemo(() => insights(entries), [entries]);
  const bare = mine.filter((e) => e.kind === "read" && !e.cover);
  const tagged = entries.some((e) => e.themes.length);
  const isRead = form.kind === "read";
  const canAdd =
    (!dated || (Boolean(form.date) && form.date <= localDay())) &&
    (isRead ? form.title.trim().length > 0 : withoutStarter(form.text).length > 0);

  return (
    <div className="fam">
      <FamilyHeader
        links={[
          { label: "Find books", href: "/#order" },
          { label: "Journal", href: "/journal" },
          { label: "Friends", href: "/feed" },
          { label: "Code", href: "https://github.com/sotextual/dogear", wide: true },
        ]}
      />
      <main>
        <section className="f-pad f-say">
          <h1>See what you keep coming back to.</h1>
          <div className="f-do">
            <p className="f-lead">
              Log what you read and what you write, and see how the themes change. Your journal is
              saved in this browser. When you save an entry, an AI reads it to find the themes, and
              dogear doesn’t keep a copy.
            </p>
            {!example && ready && !mine.length && !locked && (
              <button
                type="button"
                className="f-btn f-q"
                onClick={() => setExample(exampleEntries())}
              >
                See an example journal
              </button>
            )}
          </div>
        </section>

        {example && (
          <div className="f-pad f-sec">
            <div className="f-row j-example">
              <p>These entries are made up, and they won't be saved.</p>
              <button type="button" className="f-btn" onClick={() => setExample(null)}>
                Start my own
              </button>
            </div>
          </div>
        )}
        {locked && (
          <div className="f-pad f-sec">
            <p className="f-bad" role="alert">
              Dogear can't read the journal saved in this browser. You can't add entries for now,
              because they would replace it.
            </p>
          </div>
        )}

        {entries.length > 0 && (
          <section className="f-pad f-sec" id="shelf">
            <h2>{example ? "The example shelf" : "Your shelf"}</h2>
            <ul className="b-wood b-stack">
              {entries.map((e) => (
                <li key={e.id} style={height(e)}>
                  <a
                    href={`#entry-${e.id}`}
                    aria-label={`${e.title || "Untitled"}, ${e.kind === "read" ? "read" : "written"} ${niceDate(e.date)}`}
                  >
                    {e.kind === "read" ? (
                      <Cover book={e} />
                    ) : (
                      <Spine book={{ title: e.title || "Untitled", author: "" }} />
                    )}
                  </a>
                </li>
              ))}
            </ul>
            <div className="f-row">
              <p className="f-small f-soft">
                Books you read face out. Your own writing stands spine out. Newest is on the left.
              </p>
              {!example && bare.length > 0 && (
                <button
                  type="button"
                  className="j-link"
                  disabled={covering}
                  onClick={() => void addCovers()}
                >
                  {covering
                    ? "Looking…"
                    : `Find ${bare.length} missing ${bare.length === 1 ? "cover" : "covers"} on Open Library`}
                </button>
              )}
            </div>
          </section>
        )}

        {tagged && (
          <section className="f-pad f-sec" id="changes">
            <h2>What's changing</h2>
            <Says found={found} />
            <h2>Your themes by month</h2>
            <ThemeChart entries={entries} />
          </section>
        )}

        {!example && !locked && (
          <section className="f-pad f-sec" id="log">
            <h2>What stayed with you?</h2>
            <form
              className="j-form"
              onSubmit={(e) => {
                e.preventDefault();
                if (canAdd) add();
              }}
            >
              <fieldset className="f-choice">
                <legend className="sr-only">What are you logging?</legend>
                {(
                  [
                    ["read", "Something I read"],
                    ["wrote", "Something I wrote"],
                  ] as const
                ).map(([kind, label]) => (
                  <label key={kind}>
                    <input
                      type="radio"
                      name="kind"
                      checked={form.kind === kind}
                      onChange={() => setForm((f) => ({ ...f, kind }))}
                    />
                    {label}
                  </label>
                ))}
              </fieldset>
              {isRead && via === "search" && (
                <FindWork
                  label="What did you read?"
                  hint="Start typing a title or a writer"
                  onPick={({ title, author, cover }) => {
                    setForm((f) => ({ ...f, title, author, cover }));
                    setVia("found");
                    if (cover) return;
                    findCover(title, author)
                      .then((late) =>
                        setForm((f) =>
                          f.title === title && f.author === author ? { ...f, cover: late } : f,
                        ),
                      )
                      .catch(() => {
                        /* it keeps the cloth cover, and the shelf offers to look again */
                      });
                  }}
                  onManual={(typed) => {
                    setForm((f) => ({ ...f, title: typed, author: "", cover: null }));
                    setVia("hand");
                  }}
                />
              )}
              {isRead && via === "found" && (
                <div className="j-pick">
                  <span className="b-small">
                    <Cover book={form} />
                  </span>
                  <div>
                    <h3>{form.title}</h3>
                    <p className="f-soft">{form.author}</p>
                    <button
                      type="button"
                      className="j-link"
                      onClick={() => {
                        setForm((f) => ({ ...f, title: "", author: "", cover: null }));
                        setVia("search");
                      }}
                    >
                      Pick a different book
                    </button>
                  </div>
                </div>
              )}
              {(!isRead || via === "hand") && (
                <div className="j-two">
                  <div className="f-field">
                    <label htmlFor="title">{isRead ? "Title" : "Title (optional)"}</label>
                    <input
                      id="title"
                      value={form.title}
                      maxLength={300}
                      required={isRead}
                      onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                    />
                  </div>
                  {isRead && (
                    <div className="f-field">
                      <label htmlFor="author">Writer</label>
                      <input
                        id="author"
                        value={form.author}
                        maxLength={200}
                        onChange={(e) => setForm((f) => ({ ...f, author: e.target.value }))}
                      />
                    </div>
                  )}
                  {isRead && (
                    <button type="button" className="j-link" onClick={() => setVia("search")}>
                      Search again
                    </button>
                  )}
                </div>
              )}
              {dated ? (
                <div className="f-field j-when">
                  <label htmlFor="date">Date</label>
                  <input
                    id="date"
                    type="date"
                    required
                    value={form.date}
                    max={localDay()}
                    onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                  />
                </div>
              ) : (
                <p className="j-when">
                  <span suppressHydrationWarning>Today, {niceDate(form.date)}</span>{" "}
                  <button type="button" className="j-link" onClick={() => setDated(true)}>
                    It was another day
                  </button>
                </p>
              )}
              {isRead && (
                <fieldset className="f-choice">
                  <legend>How was it? (optional)</legend>
                  {FEELINGS.map((x) => (
                    <label key={x.id}>
                      <input
                        type="radio"
                        name="feeling"
                        checked={form.feeling === x.id}
                        onChange={() => setForm((f) => ({ ...f, feeling: x.id }))}
                      />
                      {x.label}
                    </label>
                  ))}
                </fieldset>
              )}
              <div className="f-field j-ask">
                <label htmlFor="text">{promptFor(form, turn)}</label>
                <button type="button" className="j-link" onClick={() => setTurn((n) => n + 1)}>
                  Ask me something else
                </button>
                <div className="j-words" role="group" aria-label="Start with a feeling">
                  {FEELING_WORDS.map((w) => (
                    <button
                      type="button"
                      key={w}
                      onClick={() => {
                        const text = startWith(form.text, form.kind, w);
                        // Drawn right away, so the cursor lands after the new words before anyone types.
                        flushSync(() => setForm((f) => ({ ...f, text })));
                        textBox.current?.focus();
                        textBox.current?.setSelectionRange(text.length, text.length);
                      }}
                    >
                      {w}
                    </button>
                  ))}
                </div>
                <textarea
                  ref={textBox}
                  id="text"
                  rows={6}
                  maxLength={6000}
                  value={form.text}
                  placeholder={
                    isRead
                      ? "One line is enough."
                      : "Answer that, or paste something you already wrote."
                  }
                  aria-describedby="text-help"
                  onChange={(e) => setForm((f) => ({ ...f, text: e.target.value }))}
                />
                <p id="text-help" className="f-small f-soft">
                  {isRead && "You can leave this empty. "}
                  Dogear finds themes in entries of {MIN_TEXT} characters or more, and you can add
                  your own after saving.
                </p>
              </div>
              <div className="f-row">
                <button type="submit" className="f-btn" disabled={!canAdd || !ready}>
                  Save entry
                </button>
              </div>
            </form>
          </section>
        )}

        <section className="f-pad f-sec" id="entries">
          {entries.length > 0 && <h2>{example ? "Example entries" : "Your entries"}</h2>}
          <div className="f-row" aria-live="polite">
            {status && <p>{status}</p>}
            {undo && (
              <button
                type="button"
                className="j-link"
                onClick={() => {
                  if (save([...latest.current, undo])) setStatus("Entry restored.");
                  setUndo(null);
                }}
              >
                Undo
              </button>
            )}
          </div>
          <ul className="j-list">
            {entries.map((e) => (
              <li
                key={e.id}
                id={`entry-${e.id}`}
                className={e.kind === "read" ? "j-book" : undefined}
              >
                {e.kind === "read" && (
                  <div className="b-small">
                    <Cover book={e} />
                  </div>
                )}
                <div>
                  <h3>{e.title || "Untitled"}</h3>
                  <p className="f-small f-soft">
                    {[
                      e.kind === "read" ? "Read" : "Wrote",
                      e.author,
                      niceDate(e.date),
                      FEELINGS.find((x) => x.id === e.feeling)?.label,
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </p>
                </div>
                {e.text && <p className="j-text">{e.text}</p>}
                {e.themes.length > 0 && (
                  <ul className="j-tags" aria-label="Themes">
                    {e.themes.map((t) => (
                      <li key={t.name}>
                        <b>{t.name}</b>
                        {t.quote && <span className="f-small f-soft">“{t.quote}”</span>}
                        {!example && (
                          <button
                            type="button"
                            className="j-link"
                            aria-label={`Remove the theme ${t.name}`}
                            onClick={() =>
                              change(e.id, (x) => ({
                                ...x,
                                themes: x.themes.filter((y) => y.name !== t.name),
                              }))
                            }
                          >
                            remove
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {!example && (
                  <>
                    <form
                      className="f-field j-add"
                      onSubmit={(ev) => {
                        ev.preventDefault();
                        const input = ev.currentTarget.elements.namedItem(
                          "theme",
                        ) as HTMLInputElement;
                        const name = cleanName(input.value);
                        if (!name) return;
                        change(e.id, (x) =>
                          x.themes.length >= 12 || x.themes.some((t) => t.name === name)
                            ? x
                            : { ...x, themes: [...x.themes, { name, quote: null }] },
                        );
                        input.value = "";
                      }}
                    >
                      <input
                        name="theme"
                        maxLength={40}
                        placeholder="Add a theme"
                        aria-label={`Add a theme to ${e.title || "this entry"}`}
                      />
                      <button type="submit" className="f-btn f-q">
                        Add
                      </button>
                    </form>
                    <div className="f-row">
                      {e.text.length >= MIN_TEXT && (
                        <button
                          type="button"
                          className="j-link"
                          disabled={busy !== null}
                          onClick={() => void readThemes(e)}
                        >
                          {busy === e.id ? "Finding themes…" : "Find themes with AI"}
                        </button>
                      )}
                      <button
                        type="button"
                        className="j-link"
                        aria-label={`Delete ${e.title || "this entry"}`}
                        onClick={() => {
                          if (save(latest.current.filter((x) => x.id !== e.id)))
                            setStatus("Entry deleted.");
                          setUndo(e);
                        }}
                      >
                        Delete
                      </button>
                    </div>
                    {notes[e.id] && (
                      <p className="f-small" role="status">
                        {notes[e.id]}
                      </p>
                    )}
                  </>
                )}
              </li>
            ))}
          </ul>
          {!example && !locked && ready && (
            <div className="f-row">
              {mine.length > 0 && (
                <button type="button" className="f-btn f-q" onClick={exportFile}>
                  Export my journal
                </button>
              )}
              <button type="button" className="f-btn f-q" onClick={() => file.current?.click()}>
                Import a journal
              </button>
              <input
                ref={file}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) void importFile(f);
                }}
              />
              <p className="f-small f-soft">
                Clearing your browser data deletes your journal, so export a copy now and then.
              </p>
            </div>
          )}
        </section>
      </main>
      <FamilyFooter />
    </div>
  );
}
