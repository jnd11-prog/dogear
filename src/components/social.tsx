import { useRouter } from "@tanstack/react-router";
import { useState, type CSSProperties, type ReactNode } from "react";
import { AppNav } from "@/components/app-nav";
import { FamilyFooter } from "@/components/family";
import { Cover } from "@/components/library";
import type { Viewer } from "@/lib/social/social.functions";
import { favoriteEntry, likeEntry, type Result } from "@/lib/social/social.functions";
import { listed } from "@/lib/social/ideas";
import type { Count, EntryCard, Friend, Match, Person, Work } from "@/lib/social/store";
import { stickers } from "@/lib/word-stickers";
import "../social.css";

export function SocialPage({ viewer, children }: { viewer: Viewer; children: ReactNode }) {
  return (
    <div className="fam">
      <AppNav me={viewer.me?.handle} />
      <main className="s-main">{children}</main>
      <FamilyFooter />
    </div>
  );
}

/** A section's name over a thin rule, with a way to see the rest. */
export function Head({
  children,
  href,
  more = "More",
}: {
  children: ReactNode;
  href?: string | undefined;
  more?: string;
}) {
  return (
    <div className="s-head">
      <h2>{children}</h2>
      {href && <a href={href}>{more}</a>}
    </div>
  );
}

/** A reader's picture is the sticker their username makes, so it's the same everywhere. */
export function Face({ of, size = 24 }: { of: Person; size?: number }) {
  const s = stickers(of.handle.replaceAll("_", "")).find((x) => x.kind === "word");
  if (!s) return null;
  return (
    <span
      className={`s-face w-a-${s.color} w-b-${s.second}`}
      style={{ "--size": `${size}px` } as CSSProperties}
      aria-hidden="true"
    >
      <i className={`w-${s.shape}`} />
    </span>
  );
}

const EYE =
  "M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z";
export const HAND = "M4 12h14M13 6.5 18.5 12 13 17.5";
export function Icon({ d }: { d: string }) {
  return (
    <svg className="s-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

/** How many read it, and how many of them would pass it on. */
export function Counts({ readers, passOn }: { readers: number; passOn: number }) {
  if (!readers && !passOn) return null;
  return (
    <p className="s-counts">
      <span>
        <Icon d={EYE} />
        {readers} <span className="sr-only">read it</span>
      </span>
      {passOn > 0 && (
        <span className="s-pass">
          <Icon d={HAND} />
          {passOn} <span className="sr-only">would pass it on</span>
        </span>
      )}
    </p>
  );
}

/** Covers in even columns, each with its title and whatever goes under it. */
export function Covers<T extends Work>({
  works,
  under,
}: {
  works: T[];
  under?: (w: T) => ReactNode;
}) {
  return (
    <ul className="s-covers">
      {works.map((w) => (
        <li key={w.workId}>
          <a href={workHref(w)}>
            <WorkCover work={w} />
            <b>{w.title}</b>
          </a>
          {under?.(w)}
        </li>
      ))}
    </ul>
  );
}

/** Friends as pictures, each over four books they'd show you first. */
export function People({ friends, say }: { friends: Friend[]; say?: (f: Friend) => ReactNode }) {
  return (
    <ul className="s-faces">
      {friends.map((f) => (
        <li key={f.handle}>
          <a href={`/u/${f.handle}`}>
            <Face of={f} size={88} />
            <b>{f.name}</b>
          </a>
          <span className="f-small f-soft">
            {f.read} {f.read === 1 ? "read" : "reads"}
          </span>
          {f.covers.length > 0 && (
            <span className="s-four">
              {f.covers.map((w) => (
                <a key={w.workId} href={workHref(w)} aria-label={w.title} title={w.title}>
                  <WorkCover work={w} />
                </a>
              ))}
            </span>
          )}
          {say?.(f)}
        </li>
      ))}
    </ul>
  );
}

/** Friends and great reads are two views of one place. */
export function CommunityTabs({ here }: { here: "/feed" | "/reads" }) {
  return (
    <nav className="s-tabs" aria-label="Friends and great reads">
      <a href="/feed" aria-current={here === "/feed" ? "page" : undefined}>
        From friends
      </a>
      <a href="/reads" aria-current={here === "/reads" ? "page" : undefined}>
        Great reads
      </a>
    </nav>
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

/** Words to tap, so saying what a book was about takes a second. */
export function Chips({
  title,
  options,
  value,
  max,
  onChange,
}: {
  title: string;
  options: string[];
  value: string[];
  max: number;
  onChange: (next: string[]) => void;
}) {
  const full = value.length >= max;
  return (
    <fieldset>
      <legend>
        {title} <span className="f-small f-soft">Pick up to {max}</span>
      </legend>
      <div className="f-choice">
        {options.map((o) => {
          const on = value.includes(o);
          return (
            <label key={o}>
              <input
                type="checkbox"
                checked={on}
                disabled={full && !on}
                onChange={() => onChange(on ? value.filter((v) => v !== o) : [...value, o])}
              />
              {o}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export const themeHref = (theme: string, kind: Work["kind"] = "book") =>
  `/reads?${new URLSearchParams({ ...(kind === "article" ? { kind } : {}), theme })}`;

/** Themes as links. Each one opens everything filed under it. */
export function Themes({ themes, kind }: { themes: (string | Count)[]; kind?: Work["kind"] }) {
  if (!themes.length) return null;
  return (
    <ul className="s-themes">
      {themes.map((t) => {
        const { name, n } = typeof t === "string" ? { name: t, n: 0 } : t;
        return (
          <li key={name}>
            <a href={themeHref(name, kind)}>
              {name}
              {n > 1 && <span className="f-soft"> {n}</span>}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

/** "4 books in common, and you both read about family and home" */
export function commonWords({ books, themes }: Match) {
  const shared = books ? `${books} ${books === 1 ? "book" : "books"} in common` : "";
  const about = themes.length ? `you both read about ${listed(themes)}` : "";
  const s = [shared, about].filter(Boolean).join(", and ");
  return s.charAt(0).toUpperCase() + s.slice(1);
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

export const day = (iso: string) =>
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
        {what && (
          <h3>
            <a href={workHref(entry)}>{entry.title}</a>{" "}
            {entry.year && <span className="f-soft">{entry.year}</span>}
          </h3>
        )}
        <p className="f-small f-soft s-by">
          {who && (
            <a href={`/u/${entry.by.handle}`}>
              <Face of={entry.by} />
              <b>{entry.by.name}</b>
            </a>
          )}
          <span>
            {[
              what && !who && (entry.author || entry.site),
              entry.status === "read" && entry.readOn
                ? day(entry.readOn)
                : entry.status === "read" && what
                  ? null
                  : DID[entry.status],
            ]
              .filter(Boolean)
              .join(", ")}
          </span>
        </p>
        <Review entry={entry} />
        <Themes themes={entry.themes} kind={entry.kind} />
        {(entry.feelings.length > 0 || entry.passOn) && (
          <p className="f-small f-soft">
            {[
              entry.feelings.length > 0 && `Felt ${listed(entry.feelings)}`,
              entry.passOn && (entry.feelings.length ? "would pass it on" : "Would pass it on"),
            ]
              .filter(Boolean)
              .join(", ")}
          </p>
        )}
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
            <a className="s-link" href={`${workHref(entry)}#edit`}>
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
