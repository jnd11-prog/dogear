import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { JoinFirst, SocialPage } from "@/components/social";
import { STORAGE_KEY, fromFile } from "@/lib/journal";
import { findImportedCovers } from "@/lib/social/client";
import { parseGoodreads, type ImportRow, type ParsedImport } from "@/lib/social/goodreads";
import { IMPORT_BATCH, importRows, viewer } from "@/lib/social/social.functions";

export const Route = createFileRoute("/import")({
  validateSearch: (s: Record<string, unknown>): { welcome?: string } =>
    s["welcome"] ? { welcome: String(s["welcome"]).slice(0, 40) } : {},
  loader: () => viewer(),
  head: () => ({ meta: [{ title: "Import your books to dogear" }] }),
  component: Import,
});

const FEELING = { loved: 10, fine: 6, no: 3 } as const;

/** Books from the journal in this browser. What you wrote about them stays there. */
function fromJournal(): ParsedImport {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    /* storage is off */
  }
  const rows = ((raw && fromFile(raw)) || [])
    .filter((e) => e.kind === "read" && e.title)
    .map((e): ImportRow => ({
      title: e.title,
      author: e.author,
      isbn: null,
      year: null,
      status: "read",
      rating: e.feeling && FEELING[e.feeling],
      readOn: e.date,
      addedOn: e.date,
      review: "",
    }));
  return { rows, skipped: [] };
}

function Import() {
  const v = Route.useLoaderData();
  const { welcome } = Route.useSearch();
  const [found, setFound] = useState<ParsedImport | null>(null);
  const [reviews, setReviews] = useState(true);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<{ sent: number; added: number; finished: boolean } | null>(null);
  const [covers, setCovers] = useState("");
  const [error, setError] = useState("");
  const me = v.me;
  if (!me)
    return (
      <SocialPage viewer={v}>
        <JoinFirst
          viewer={v}
          title="Bring your Goodreads library."
          why="Make a profile first. Then your books, ratings, dates and reviews can move over."
        />
      </SocialPage>
    );

  function show(next: ParsedImport | null, problem: string) {
    setDone(null);
    setCovers("");
    setFound(next?.rows.length ? next : null);
    setError(next?.rows.length ? "" : problem);
  }

  async function run(rows: ImportRow[]) {
    setBusy(true);
    setError("");
    let sent = 0;
    let added = 0;
    try {
      for (; sent < rows.length;) {
        const part = rows
          .slice(sent, sent + IMPORT_BATCH)
          .map((r) => (reviews ? r : { ...r, review: "" }));
        const r = await importRows({ data: part });
        if (!r.ok) {
          setError(r.error);
          return;
        }
        sent += part.length;
        added += r.data;
        setDone({ sent, added, finished: sent >= rows.length });
      }
    } catch {
      setError(
        `The import stopped after ${sent} of ${rows.length}. Press the button again, and dogear will skip what's already there.`,
      );
      return;
    } finally {
      setBusy(false);
    }
    try {
      setCovers("Finding covers on Open Library. You can leave this page at any time.");
      const total = await findImportedCovers((n) =>
        setCovers(
          `Finding covers on Open Library: ${n} so far. You can leave this page at any time.`,
        ),
      );
      setCovers(total ? `Found ${total} ${total === 1 ? "cover" : "covers"}.` : "");
    } catch {
      setCovers("Open Library stopped answering, so some books have a plain cover for now.");
    }
  }

  const rows = found?.rows ?? [];
  const count = (s: ImportRow["status"]) => rows.filter((r) => r.status === s).length;
  const written = rows.filter((r) => r.review).length;

  return (
    <SocialPage viewer={v}>
      <section className="f-pad f-say">
        <h1>{welcome ? `Welcome, ${me.name}. Bring your books.` : "Bring your books"}</h1>
        <div className="f-do">
          <p className="f-lead">
            Your books, star ratings, dates and reviews can move over from Goodreads. Dogear skips
            your private notes.
          </p>
          {welcome && <a href="/log">Skip this and log one book</a>}
        </div>
      </section>
      <section className="f-pad f-sec">
        <ol className="s-steps">
          <li>
            On a computer, open{" "}
            <a
              href="https://www.goodreads.com/review/import"
              target="_blank"
              rel="noopener noreferrer"
            >
              Goodreads import and export
            </a>{" "}
            and press Export Library. The Goodreads app doesn't have this button.
          </li>
          <li>Wait for the link to your export to show up on that page, then download the file.</li>
          <li>Choose the file here. You'll see what's in it before anything is saved.</li>
        </ol>
        <div className="f-row">
          <label className="f-btn s-file">
            Choose the Goodreads file
            <input
              type="file"
              accept=".csv,text/csv"
              disabled={busy}
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (!f) return;
                if (f.size > 30_000_000)
                  return show(null, "That file is too big to be a Goodreads export.");
                void f
                  .text()
                  .then((t) =>
                    show(
                      parseGoodreads(t),
                      "That doesn't look like a Goodreads export. Look for goodreads_library_export.csv.",
                    ),
                  );
              }}
            />
          </label>
          <button
            type="button"
            className="s-link"
            disabled={busy}
            onClick={() =>
              show(fromJournal(), "The journal in this browser doesn't have any books yet.")
            }
          >
            Use the books in my dogear journal
          </button>
        </div>
        {error && (
          <p className="f-bad" role="alert">
            {error}
          </p>
        )}

        {found && !done?.finished && (
          <div className="s-panel">
            <h2>
              {rows.length} {rows.length === 1 ? "book" : "books"} ready to add
            </h2>
            <p>
              {count("read")} read, {count("reading")} reading now, {count("want")} to read.{" "}
              {rows.filter((r) => r.rating).length} have a rating.
            </p>
            {found.skipped.length > 0 && (
              <p className="f-small f-soft">
                Dogear will skip {found.skipped.map((s) => `${s.count} on "${s.shelf}"`).join(", ")}
                , because it doesn't have those shelves.
              </p>
            )}
            {written > 0 && (
              <label className="s-check">
                <input
                  type="checkbox"
                  checked={reviews}
                  onChange={(e) => setReviews(e.target.checked)}
                />
                Bring my {written} {written === 1 ? "review" : "reviews"} too
              </label>
            )}
            <p className="f-small f-soft">
              {me.visibility === "public"
                ? "Your shelf is public, so anyone will be able to see these."
                : me.visibility === "friends"
                  ? "Your friends will be able to see these."
                  : "Only you will be able to see these."}{" "}
              <a href="/settings">Change who can see your shelf</a>
            </p>
            <div className="f-row">
              <button
                type="button"
                className="f-btn"
                disabled={busy}
                onClick={() => void run(rows)}
              >
                {busy ? `Adding… ${done?.sent ?? 0} of ${rows.length}` : "Add them to my shelf"}
              </button>
            </div>
          </div>
        )}

        <div aria-live="polite">
          {done?.finished && (
            <div className="s-panel">
              <h2>
                Added {done.added} {done.added === 1 ? "book" : "books"}
              </h2>
              {done.added < rows.length && (
                <p>
                  {rows.length - done.added} {rows.length - done.added === 1 ? "was" : "were"}{" "}
                  already on your shelf, so dogear left your version alone.
                </p>
              )}
              {covers && <p>{covers}</p>}
              <div className="f-row">
                <a className="f-btn" href={`/u/${me.handle}`}>
                  See your shelf
                </a>
                <a className="f-btn f-q" href="/friends">
                  Invite a friend
                </a>
              </div>
            </div>
          )}
        </div>
      </section>
    </SocialPage>
  );
}
