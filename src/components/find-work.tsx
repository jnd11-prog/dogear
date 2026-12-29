import { useEffect, useId, useRef, useState } from "react";
import { Cover } from "@/components/library";
import { suggestBooks, typedQuery, type FoundBook } from "@/lib/find-book";
import "../find-work.css";

export type Work = { title: string; author: string; year: number | null; cover: number | null };

const WAIT_MS = 350;
const GIVE_UP_MS = 12_000;

/**
 * One box that searches Open Library by title or writer as you type. It keeps no state of the page
 * around it: `onPick` gets the chosen book, and `onManual` gets the typed words when it isn't there.
 */
export function FindWork({
  label,
  hint,
  autoFocus = false,
  onPick,
  onManual,
}: {
  label: string;
  hint?: string;
  autoFocus?: boolean;
  onPick: (work: Work) => void;
  onManual: (typed: string) => void;
}) {
  const id = useId();
  const [typed, setTyped] = useState("");
  const [found, setFound] = useState<FoundBook[] | null>(null);
  const [state, setState] = useState<"idle" | "looking" | "failed">("idle");
  const [at, setAt] = useState(-1);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (autoFocus) box.current?.focus();
  }, [autoFocus]);

  const query = typedQuery(typed);
  useEffect(() => {
    setAt(-1);
    if (!query) {
      setFound(null);
      setState("idle");
      return;
    }
    // Leaving this effect cancels the request, so an old answer can't replace a newer one.
    const stop = new AbortController();
    let left = false;
    setState("looking");
    const wait = setTimeout(() => {
      const giveUp = setTimeout(() => stop.abort(), GIVE_UP_MS);
      suggestBooks(query, { signal: stop.signal })
        .then((books) => {
          if (left) return;
          setFound(books);
          setState("idle");
        })
        .catch(() => {
          if (left) return;
          setFound(null);
          setState("failed");
        })
        .finally(() => clearTimeout(giveUp));
    }, WAIT_MS);
    return () => {
      left = true;
      clearTimeout(wait);
      stop.abort();
    };
  }, [query]);

  const books = found ?? [];
  // The last row adds the book by hand, so a dead end is never more than one tap from the form.
  const rows = books.length + 1;
  const showing = open && typed.trim().length > 0;
  const choose = (i: number) => {
    const b = books[i];
    if (b) onPick({ title: b.title, author: b.author, year: b.year, cover: b.cover });
    else onManual(typed.trim());
  };

  return (
    <div
      className="f-field fw"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <label htmlFor={id}>{label}</label>
      <input
        ref={box}
        id={id}
        role="combobox"
        type="text"
        autoComplete="off"
        spellCheck={false}
        maxLength={300}
        value={typed}
        placeholder={hint}
        aria-autocomplete="list"
        aria-expanded={showing}
        aria-controls={`${id}-list`}
        aria-activedescendant={showing && at >= 0 ? `${id}-${at}` : undefined}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setTyped(e.target.value);
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
            setAt((n) => (e.key === "ArrowDown" ? (n + 1) % rows : (n <= 0 ? rows : n) - 1));
          } else if (e.key === "Enter") {
            // Enter picks a book here. It shouldn't send the form around it.
            e.preventDefault();
            if (showing && at >= 0) choose(at);
          } else if (e.key === "Escape") setOpen(false);
        }}
      />
      <p className="f-small f-soft" role="status">
        {state === "looking" && "Looking on Open Library…"}
        {state === "failed" && "Open Library isn't answering. You can add the book by hand."}
        {state === "idle" &&
          showing &&
          found &&
          (books.length
            ? `${books.length} ${books.length === 1 ? "match" : "matches"}`
            : "Open Library didn't find that one.")}
      </p>
      <ul id={`${id}-list`} role="listbox" aria-label={label} hidden={!showing}>
        {books.map((b, i) => (
          <li
            key={b.key}
            id={`${id}-${i}`}
            role="option"
            aria-selected={i === at}
            // Keeps the box focused, so the list doesn't close before the click lands.
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => choose(i)}
          >
            <span className="b-small">
              <Cover book={b} />
            </span>
            <span>
              <b>{b.title}</b>
              <span className="f-small f-soft">
                {[b.author, b.year].filter(Boolean).join(", ")}
              </span>
            </span>
          </li>
        ))}
        <li
          id={`${id}-${books.length}`}
          role="option"
          aria-selected={at === books.length}
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => choose(books.length)}
        >
          <span>
            Add “<b>{typed.trim()}</b>” by hand
          </span>
        </li>
      </ul>
    </div>
  );
}
