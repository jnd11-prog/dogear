import { useEffect, useId, useRef, useState } from "react";
import { Cover } from "@/components/library";
import {
  mergeBooks,
  searchCatalog,
  suggestBooks,
  typedQuery,
  type FoundBook,
} from "@/lib/find-book";
import "../find-work.css";

export type Work = { title: string; author: string; year: number | null; cover: number | null };

// Open Library is a slow, volunteer-run service, so it is asked only after a real pause.
const QUICK_WAIT_MS = 200;
const SLOW_WAIT_MS = 700;
const GIVE_UP_MS = 12_000;

/**
 * One box that searches by title or writer as you type: Wikidata answers at once, then Open Library
 * adds covers and rarer books. It keeps no state of the page around it. `onPick` gets the chosen
 * book, whose cover is null if Open Library hadn't answered yet, and `onManual` gets the typed words.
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
  const [quick, setQuick] = useState<FoundBook[]>([]);
  const [slow, setSlow] = useState<FoundBook[]>([]);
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
    setSlow([]);
    if (!query) {
      setQuick([]);
      setState("idle");
      return;
    }
    // Leaving this effect cancels both requests, so an old answer can't replace a newer one.
    const stop = new AbortController();
    const { signal } = stop;
    setState("looking");
    const soon = setTimeout(() => {
      suggestBooks(query, { signal }).then(
        (books) => !signal.aborted && setQuick(books),
        () => !signal.aborted && setQuick([]),
      );
    }, QUICK_WAIT_MS);
    let gaveUp = false;
    let giveUp: ReturnType<typeof setTimeout> | undefined;
    const later = setTimeout(() => {
      giveUp = setTimeout(() => {
        gaveUp = true;
        setState("failed");
      }, GIVE_UP_MS);
      searchCatalog(query, { signal })
        .then(
          (books) => {
            if (signal.aborted) return;
            setSlow(books);
            setState("idle");
          },
          () => {
            if (!signal.aborted && !gaveUp) setState("failed");
          },
        )
        .finally(() => clearTimeout(giveUp));
    }, SLOW_WAIT_MS);
    return () => {
      for (const t of [soon, later, giveUp]) clearTimeout(t);
      stop.abort();
    };
  }, [query]);

  const books = mergeBooks(typed, quick, slow);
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
        {!query && "Searches Wikidata and Open Library as you type."}
        {query && state === "looking" && "Looking on Open Library too…"}
        {query &&
          state === "failed" &&
          !books.length &&
          "The search isn't answering. You can add it by hand."}
        {query &&
          state === "failed" &&
          books.length > 0 &&
          "Open Library isn't answering, so some books are missing."}
        {query &&
          state === "idle" &&
          (books.length
            ? `${books.length} ${books.length === 1 ? "match" : "matches"}`
            : "Neither one has that book. Check the spelling, or add it by hand.")}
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
