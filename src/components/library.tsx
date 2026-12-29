import { useEffect, useRef, useState, type ReactNode } from "react";
import { seed, type OnShelf } from "@/lib/on-shelf";
import { WordSheet } from "@/components/word-sheet";
import "../library.css";

const cloth = (b: OnShelf) => `oklch(0.42 0.1 ${seed(b.title + b.author) % 360})`;

// default=false makes Open Library answer 404 for a missing cover, not a blank picture.
const coverUrl = (id: number, size: "M" | "L") =>
  `https://covers.openlibrary.org/b/id/${id}-${size}.jpg?default=false`;

/**
 * The book's real cover from Open Library. A cover made from its title sits behind it, and shows when the
 * catalog has no picture. It's decorative: put the title in the text or the link around it.
 */
export function Cover({ book, large = false }: { book: OnShelf; large?: boolean }) {
  const [broken, setBroken] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  const id = book.cover;
  useEffect(() => {
    // The picture can fail before React is ready to hear about it.
    const el = img.current;
    setBroken(Boolean(el?.complete && el.naturalWidth === 0 && el.currentSrc));
  }, [id]);
  return (
    <span className="b-cover" aria-hidden="true">
      <span className="b-cloth">
        <WordSheet text={book.title} />
        <b>{book.title}</b>
        <span>{book.author}</span>
      </span>
      {id && !broken && (
        <img
          ref={img}
          src={coverUrl(id, "M")}
          srcSet={large ? `${coverUrl(id, "M")} 1x, ${coverUrl(id, "L")} 2x` : undefined}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
        />
      )}
    </span>
  );
}

/** A book turned spine out, with the kind of author label a library sticks on. */
export function Spine({ book }: { book: OnShelf }) {
  const n = seed(book.title);
  const last = (book.author || book.title).split(" ").at(-1) ?? "";
  return (
    <span
      className="b-spine"
      aria-hidden="true"
      style={{ background: cloth(book), height: `${84 + (n % 14)}%`, width: 30 + (n % 9) }}
    >
      <b>{book.title}</b>
      <span>{last.slice(0, 3).toUpperCase()}</span>
    </span>
  );
}

/** One row of books with its name above it. Children are <li> elements. It shows as many as fit. */
export function Shelf({ name, children }: { name: string; children: ReactNode }) {
  return (
    <section className="b-shelf" aria-label={name}>
      <p className="b-plate">{name}</p>
      <ul>{children}</ul>
    </section>
  );
}
