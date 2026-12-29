import { useRouter } from "@tanstack/react-router";
import { useState, type ReactNode } from "react";
import { FamilyFooter, FamilyHeader } from "@/components/family";
import { Cover } from "@/components/library";
import type { Viewer } from "@/lib/social/social.functions";
import { favoriteEntry, likeEntry, type Result } from "@/lib/social/social.functions";
import type { EntryCard, Work } from "@/lib/social/store";
import { starWords } from "@/lib/social/works";
import "../social.css";

export function SocialPage({ viewer, children }: { viewer: Viewer; children: ReactNode }) {
  const { me } = viewer;
  return (
    <div className="fam">
      <FamilyHeader
        links={[
          { label: "Find books", href: "/", wide: true },
          { label: "Journal", href: "/journal", wide: true },
          { label: "Great reads", href: "/reads", wide: Boolean(me) },
          ...(me
            ? [
                { label: "Friends", href: "/feed" },
                { label: "Log", href: "/log" },
                { label: "You", href: `/u/${me.handle}` },
              ]
            : [{ label: "Join", href: "/join" }]),
        ]}
      />
      <main className="s-main">{children}</main>
      <FamilyFooter />
    </div>
  );
}

/** What a page shows when it needs a signed-in reader and there isn't one. */
export function JoinFirst({ viewer, title, why }: { viewer: Viewer; title: string; why: string }) {
  return (
    <section className="f-pad f-say">
      <h1>{title}</h1>
      <div className="f-do">
        <p className="f-lead">{viewer.on ? why : "Accounts aren't on yet. Check back soon."}</p>
        <div className="f-row">
          {viewer.on && (
            <a className="f-btn" href="/join">
              {viewer.signedIn ? "Finish your profile" : "Join or sign in"}
            </a>
          )}
          <a className="f-btn f-q" href="/u/example">
            See an example profile
          </a>
        </div>
      </div>
    </section>
  );
}

const STAR = "M12 1.8l3.1 6.5 7.1.9-5.2 4.9 1.3 7.1L12 17.8l-6.3 3.4L7 14.1 1.8 9.2l7.1-.9z";

/** Five stars filled to the rating. Ratings run from 1 to 10, two for each star. */
export function Stars({ rating, plain = false }: { rating: number; plain?: boolean }) {
  return (
    <span
      className="s-stars"
      role={plain ? undefined : "img"}
      aria-hidden={plain || undefined}
      aria-label={plain ? undefined : starWords(rating)}
    >
      <span style={{ width: `${rating * 10}%` }}>
        <StarRow />
      </span>
      <StarRow />
    </span>
  );
}
const StarRow = () => (
  <svg viewBox="0 0 120 24" aria-hidden="true">
    {[0, 1, 2, 3, 4].map((n) => (
      <path key={n} d={STAR} transform={`translate(${n * 24} 0)`} />
    ))}
  </svg>
);

/** Ten radio buttons laid over five stars, so half a star is one tap or one arrow key. */
export function StarPicker({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (v: number | null) => void;
}) {
  return (
    <fieldset className="s-pick">
      <legend>Rating (optional)</legend>
      <div className="f-row">
        <span className="s-pick-stars">
          <Stars rating={value ?? 0} plain />
          {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
            <input
              key={n}
              type="radio"
              name="rating"
              aria-label={starWords(n)}
              checked={value === n}
              onChange={() => onChange(n)}
              style={{ left: `${(n - 1) * 10}%` }}
            />
          ))}
        </span>
        <span aria-live="polite">{value ? starWords(value) : "Not rated"}</span>
        {value && (
          <button type="button" className="s-link" onClick={() => onChange(null)}>
            Clear rating
          </button>
        )}
      </div>
    </fieldset>
  );
}

/** A book shows its cover. An article shows a sheet of paper with the site's name on it. */
export function WorkCover({ work }: { work: Work }) {
  if (work.kind === "book") return <Cover book={work} />;
  return (
    <span className="b-cover s-paper" aria-hidden="true">
      <b>{work.title}</b>
      <span>{work.site}</span>
    </span>
  );
}

export const workHref = (w: Work) => (w.workId > 0 ? `/read/${w.workId}` : undefined);

const day = (iso: string) =>
  new Date(iso.length === 10 ? `${iso}T00:00:00Z` : iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

const DID = { read: "Read", reading: "Reading now", want: "Wants to read" };

/** Runs a change, then reloads the page's data. Errors come back as a sentence to show. */
export function useChange() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function change<T>(run: () => Promise<Result<T>>): Promise<T | null> {
    setBusy(true);
    setError("");
    try {
      const r = await run();
      if (!r.ok) {
        setError(r.error);
        return null;
      }
      await router.invalidate();
      return r.data;
    } catch {
      setError("Dogear didn't answer. Check your connection and try again.");
      return null;
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, setError, change };
}

function Review({ entry }: { entry: EntryCard }) {
  if (!entry.review) return null;
  const words = <p className="s-words">{entry.review}</p>;
  return entry.spoilers ? (
    <details>
      <summary>This review has spoilers. Show it</summary>
      {words}
    </details>
  ) : (
    words
  );
}

export function Entry({
  entry,
  viewer,
  who = true,
  what = true,
}: {
  entry: EntryCard;
  viewer: Viewer;
  who?: boolean;
  what?: boolean;
}) {
  const { busy, error, change } = useChange();
  const mine = viewer.me?.handle === entry.by.handle;
  const real = entry.id > 0;
  return (
    <li className={what ? "s-entry" : "s-entry s-bare"}>
      {what && (
        <a className="b-small" href={workHref(entry)} aria-hidden="true" tabIndex={-1}>
          <WorkCover work={entry} />
        </a>
      )}
      <div>
        {who && (
          <p className="f-small">
            <a href={`/u/${entry.by.handle}`}>
              <b>{entry.by.name}</b>
            </a>
          </p>
        )}
        {what && (
          <h3>
            <a href={workHref(entry)}>{entry.title}</a>
          </h3>
        )}
        <p className="f-small f-soft">
          {[
            what && (entry.author || entry.site),
            entry.status === "read" && entry.readOn
              ? `Read ${day(entry.readOn)}`
              : entry.status === "read" && what
                ? null
                : DID[entry.status],
          ]
            .filter(Boolean)
            .join(", ")}
        </p>
        {entry.rating && <Stars rating={entry.rating} />}
        <Review entry={entry} />
        <div className="f-row">
          {real && viewer.me && !mine && entry.status === "read" && (
            <button
              type="button"
              className="s-link"
              aria-pressed={entry.liked}
              disabled={busy}
              onClick={() =>
                void change(() => likeEntry({ data: { id: entry.id, on: !entry.liked } }))
              }
            >
              {entry.liked ? "Liked" : "Like"}
            </button>
          )}
          {entry.likes > 0 && (
            <span className="f-small f-soft">
              {entry.likes} {entry.likes === 1 ? "like" : "likes"}
            </span>
          )}
          {real && mine && what && (
            <a className="s-link" href={workHref(entry)}>
              Edit
            </a>
          )}
          {real && mine && entry.status === "read" && (
            <button
              type="button"
              className="s-link"
              aria-pressed={entry.favorite}
              disabled={busy}
              onClick={() =>
                void change(() => favoriteEntry({ data: { id: entry.id, on: !entry.favorite } }))
              }
            >
              {entry.favorite ? "Remove from favorites" : "Make it a favorite"}
            </button>
          )}
        </div>
        {error && (
          <p className="f-bad" role="alert">
            {error}
          </p>
        )}
      </div>
    </li>
  );
}
