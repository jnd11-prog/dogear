import { useEffect, useRef, useState, type FormEvent } from "react";
import { FindWork } from "@/components/find-work";
import { Cover } from "@/components/library";
import { StarPicker, useChange } from "@/components/social";
import { findCover } from "@/lib/find-book";
import { localDay } from "@/lib/journal";
import type { Status } from "@/lib/social/goodreads";
import { logEntry, removeEntry } from "@/lib/social/social.functions";
import type { EntryCard } from "@/lib/social/store";
import { articleUrl } from "@/lib/social/works";

export type LogStart = {
  kind?: "book" | "article" | undefined;
  title?: string | undefined;
  author?: string | undefined;
  cover?: number | undefined;
  url?: string | undefined;
};

const STATUS: [Status, string][] = [
  ["read", "I read it"],
  ["reading", "I'm reading it"],
  ["want", "I want to read it"],
];

/** Logs something new, or edits what's already on the shelf when `workId` is set. */
export function LogForm({
  workId,
  mine = null,
  start = {},
  onSaved,
}: {
  workId?: number;
  mine?: EntryCard | null;
  start?: LogStart;
  onSaved?: (workId: number) => void;
}) {
  const [kind, setKind] = useState(start.kind ?? "book");
  const [title, setTitle] = useState(start.title ?? "");
  const [author, setAuthor] = useState(start.author ?? "");
  const [url, setUrl] = useState(start.url ?? "");
  const [picked, setPicked] = useState<{ cover: number | null; year: number | null }>({
    cover: start.cover ?? null,
    year: null,
  });
  // A book is searched for first. "found" shows the pick, and "hand" shows the title and author boxes.
  const [via, setVia] = useState<"search" | "found" | "hand">(
    !start.title ? "search" : start.author ? "found" : "hand",
  );
  const pickedName = useRef<HTMLParagraphElement>(null);
  const pickedHere = useRef(false);
  // The search box is gone after a pick, so the keyboard and screen readers move to the book.
  useEffect(() => {
    if (via === "found" && pickedHere.current) pickedName.current?.focus();
  }, [via]);
  // A slow cover belongs to one pick, so a newer pick turns the older answer away.
  const pickNumber = useRef(0);
  const [status, setStatus] = useState<Status>(mine?.status ?? "read");
  const [rating, setRating] = useState<number | null>(mine?.rating ?? null);
  const [review, setReview] = useState(mine?.review ?? "");
  const [spoilers, setSpoilers] = useState(mine?.spoilers ?? false);
  const [readOn, setReadOn] = useState(mine?.readOn ?? "");
  // Something new starts with today's date, set in the browser because the server's day can differ.
  useEffect(() => {
    if (!mine) setReadOn(localDay());
  }, [mine]);
  const [saved, setSaved] = useState(false);
  const { busy, error, setError, change } = useChange();
  const isNew = workId === undefined;

  function pick(book: {
    title: string;
    author: string;
    year: number | null;
    cover: number | null;
  }) {
    const n = ++pickNumber.current;
    pickedHere.current = true;
    setError("");
    setTitle(book.title);
    setAuthor(book.author);
    setPicked({ cover: book.cover, year: book.year });
    // Some books come without a writer, which the shelf needs, so that one is typed in.
    setVia(book.author ? "found" : "hand");
    if (book.cover || !book.author) return;
    findCover(book.title, book.author)
      .then((cover) => {
        if (n === pickNumber.current) setPicked((p) => ({ ...p, cover }));
      })
      .catch(() => {
        /* it keeps the cloth cover */
      });
  }

  function byHand(typed: string) {
    pickNumber.current++;
    setError("");
    setTitle(typed);
    setAuthor("");
    setPicked({ cover: null, year: null });
    setVia("hand");
  }

  function searchAgain() {
    byHand("");
    setVia("search");
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (isNew && kind === "book" && via === "search")
      return setError("Pick a book from the list first, or add it by hand.");
    if (isNew && kind === "article" && !articleUrl(url))
      return setError("That link doesn't look right. Copy it from your browser's address bar.");
    const work = !isNew
      ? { workId }
      : kind === "article"
        ? { kind, title, author, url }
        : { kind, title, author, ...picked };
    const r = await change(() =>
      logEntry({ data: { work, status, rating, review, spoilers, readOn: readOn || null } }),
    );
    if (!r) return;
    setSaved(true);
    onSaved?.(r.workId);
  }

  return (
    <form className="s-form" onSubmit={(e) => void submit(e)} onChange={() => setSaved(false)}>
      {isNew && (
        <>
          <fieldset className="f-choice">
            <legend className="sr-only">What are you logging?</legend>
            {(["book", "article"] as const).map((k) => (
              <label key={k}>
                <input type="radio" name="kind" checked={kind === k} onChange={() => setKind(k)} />
                {k === "book" ? "A book" : "An article or essay"}
              </label>
            ))}
          </fieldset>
          {kind === "article" && (
            <div className="f-field">
              <label htmlFor="url">Link</label>
              <input
                id="url"
                inputMode="url"
                required
                maxLength={2000}
                value={url}
                placeholder="https://"
                onChange={(e) => setUrl(e.target.value)}
              />
            </div>
          )}
          {kind === "book" && via === "search" && (
            <FindWork
              label="What did you read?"
              hint="Start typing a title or a writer"
              onPick={pick}
              onManual={byHand}
            />
          )}
          {kind === "book" && via === "found" && (
            <div className="s-chosen">
              <span className="b-small">
                <Cover book={{ title, author, cover: picked.cover }} />
              </span>
              <div>
                <p ref={pickedName} tabIndex={-1}>
                  <b>{title}</b>
                  <br />
                  <span className="f-small f-soft">
                    {[author, picked.year].filter(Boolean).join(", ")}
                  </span>
                </p>
                <button type="button" className="s-link" onClick={searchAgain}>
                  Pick a different book
                </button>
              </div>
            </div>
          )}
          {(kind === "article" || via === "hand") && (
            <div className="s-two">
              <div className="f-field">
                <label htmlFor="title">Title</label>
                <input
                  id="title"
                  required
                  maxLength={300}
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setPicked({ cover: null, year: null });
                  }}
                />
              </div>
              <div className="f-field">
                <label htmlFor="author">{kind === "book" ? "Author" : "Writer (optional)"}</label>
                <input
                  id="author"
                  required={kind === "book"}
                  maxLength={200}
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                />
              </div>
            </div>
          )}
          {kind === "book" && via === "hand" && (
            <button type="button" className="s-link" onClick={searchAgain}>
              Search again
            </button>
          )}
        </>
      )}

      <fieldset className="f-choice">
        <legend className="sr-only">Where are you with it?</legend>
        {STATUS.map(([s, label]) => (
          <label key={s}>
            <input
              type="radio"
              name="status"
              checked={status === s}
              onChange={() => setStatus(s)}
            />
            {label}
          </label>
        ))}
      </fieldset>

      {status === "read" && (
        <>
          <StarPicker value={rating} onChange={setRating} />
          <div className="f-field s-date">
            <label htmlFor="readOn">Date you finished (optional)</label>
            <input
              id="readOn"
              type="date"
              max={localDay()}
              value={readOn}
              onChange={(e) => setReadOn(e.target.value)}
            />
          </div>
          <div className="f-field">
            <label htmlFor="review">Review (optional)</label>
            <textarea
              id="review"
              rows={5}
              maxLength={5000}
              value={review}
              onChange={(e) => setReview(e.target.value)}
            />
          </div>
          {review.trim() && (
            <label className="s-check">
              <input
                type="checkbox"
                checked={spoilers}
                onChange={(e) => setSpoilers(e.target.checked)}
              />
              This review has spoilers
            </label>
          )}
        </>
      )}

      {error && (
        <p className="f-bad" role="alert">
          {error}
        </p>
      )}
      <div className="f-row">
        <button type="submit" className="f-btn" disabled={busy}>
          {busy ? "Saving…" : mine ? "Save changes" : "Save to your shelf"}
        </button>
        {mine && (
          <button
            type="button"
            className="s-link"
            disabled={busy}
            onClick={() =>
              void change(() => removeEntry({ data: mine.id })).then(() => {
                setStatus("read");
                setRating(null);
                setReview("");
                setSpoilers(false);
              })
            }
          >
            Take it off your shelf
          </button>
        )}
        <span role="status">{saved && !error ? "Saved." : ""}</span>
      </div>
    </form>
  );
}
