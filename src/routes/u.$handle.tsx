import { createFileRoute, notFound } from "@tanstack/react-router";
import { useState } from "react";
import { Entry, SocialPage, Stars, WorkCover, useChange, workHref } from "@/components/social";
import { exampleProfile } from "@/lib/social/example";
import {
  changeBlock,
  changeFriend,
  getProfile,
  sendReport,
  viewer,
} from "@/lib/social/social.functions";
import type { ProfilePage } from "@/lib/social/store";
import { starWords } from "@/lib/social/works";

const TABS = [
  ["read", "Read"],
  ["reviews", "Reviews"],
  ["reading", "Reading now"],
  ["want", "Wants to read"],
] as const;

export const Route = createFileRoute("/u/$handle")({
  validateSearch: (s: Record<string, unknown>): { tab?: ProfilePage["tab"]; page?: number } => ({
    ...(TABS.some(([t]) => t === s["tab"]) ? { tab: s["tab"] as ProfilePage["tab"] } : {}),
    ...(Number.isInteger(s["page"]) && Number(s["page"]) > 0 && Number(s["page"]) <= 1000
      ? { page: Number(s["page"]) }
      : {}),
  }),
  loaderDeps: ({ search }) => search,
  loader: async ({ params, deps }) => {
    const tab = deps.tab ?? "read";
    if (params.handle === "example") return { ...(await viewer()), data: exampleProfile(tab) };
    const v = await getProfile({
      data: { handle: params.handle.slice(0, 40), tab, page: deps.page ?? 0 },
    });
    if (!v.data) throw notFound();
    return { ...v, data: v.data };
  },
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? `${loaderData.data.name} on dogear` : "dogear" }],
  }),
  component: Profile,
});

function Profile() {
  const v = Route.useLoaderData();
  const { page = 0 } = Route.useSearch();
  const p = v.data;
  const example = p.handle === "example";
  const mine = p.relation === "self";
  const top = Math.max(...p.ratings, 1);
  const rated = p.ratings.reduce((a, b) => a + b, 0);
  const here = `/u/${p.handle}`;

  return (
    <SocialPage viewer={v}>
      {example && (
        <div className="f-pad s-note">
          <p>This reader is made up, so you can see what a profile looks like.</p>
          {v.on && !v.me && (
            <a className="f-btn" href="/join">
              Make yours
            </a>
          )}
        </div>
      )}
      <section className="f-pad s-top">
        <div>
          <h1>{p.name}</h1>
          <p className="f-soft">@{p.handle}</p>
          {p.bio && <p className="s-words">{p.bio}</p>}
          <div className="f-row">
            {mine ? (
              <>
                <a className="f-btn" href="/log">
                  Log a book or article
                </a>
                <a className="f-btn f-q" href="/settings">
                  Edit profile
                </a>
                <a className="f-btn f-q" href="/import">
                  Import from Goodreads
                </a>
              </>
            ) : (
              !example && <FriendButton p={p} signedIn={Boolean(v.me)} />
            )}
          </div>
          {p.match && !mine && (
            <p className="s-match">
              <b>{p.match.percent}%</b> taste match, from {p.match.shared} things you both rated
            </p>
          )}
        </div>
        {p.open && (
          <dl className="s-stats">
            {(
              [
                [p.stats.read, "books"],
                [p.stats.articles, "articles"],
                [p.stats.thisYear, "read this year"],
                [p.stats.friends, p.stats.friends === 1 ? "friend" : "friends"],
              ] as const
            ).map(([n, what]) => (
              <div key={what}>
                <dt>{what}</dt>
                <dd>{n}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      {!p.open ? (
        <section className="f-pad f-sec">
          <h2>
            {p.relation === "blocked"
              ? `You blocked ${p.name}, so you can't see each other's shelves.`
              : `${p.name} shares this shelf with friends.`}
          </h2>
        </section>
      ) : (
        <>
          {(p.favorites.length > 0 || p.gold.length > 0 || mine) && (
            <section className="f-pad f-sec">
              <h2>Favorites</h2>
              <ul className="b-wood b-stack s-shelf">
                {p.favorites.map((e) => (
                  <li key={e.id}>
                    <a href={workHref(e)} aria-label={e.title}>
                      <WorkCover work={e} />
                    </a>
                  </li>
                ))}
                {p.gold.map((g, i) => (
                  <li key={i}>
                    <span
                      className="b-spine s-gold"
                      role="img"
                      aria-label={`Gold book for ${g.name ?? "a friend"}`}
                    >
                      <b>{g.name ?? "a friend"}</b>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="f-small f-soft">
                {!p.favorites.length && mine
                  ? "Pick up to four favorites from the list below. "
                  : ""}
                {p.gold.length
                  ? "A gold book marks a friend who joined through an invite. "
                  : mine
                    ? "Invite a friend, and you both get a gold book here when they log something. "
                    : ""}
                {mine && <a href="/friends">Invite a friend</a>}
              </p>
            </section>
          )}

          {rated > 0 && (
            <section className="f-pad f-sec">
              <h2>Ratings</h2>
              <ol className="s-bars">
                {p.ratings.map((n, i) => (
                  <li key={i}>
                    <span className="sr-only">
                      {starWords(i + 1)}: {n}
                    </span>
                    <span className="f-small" aria-hidden="true">
                      {n || ""}
                    </span>
                    <i aria-hidden="true" style={{ height: `${(n / top) * 88}px` }} />
                  </li>
                ))}
              </ol>
              <div className="s-ends" aria-hidden="true">
                <Stars rating={1} plain />
                <Stars rating={10} plain />
              </div>
            </section>
          )}

          <section className="f-pad f-sec" id="shelf">
            <nav className="s-tabs" aria-label="Shelves">
              {TABS.map(([t, name]) => (
                <a
                  key={t}
                  href={`${here}?tab=${t}#shelf`}
                  aria-current={p.tab === t ? "page" : undefined}
                >
                  {t === "want" && mine ? "Want to read" : name}
                </a>
              ))}
            </nav>
            {p.entries.length ? (
              <ul className="s-list">
                {p.entries.map((e) => (
                  <Entry key={e.id} entry={e} viewer={v} who={false} />
                ))}
              </ul>
            ) : (
              <p className="f-soft">This shelf is empty.</p>
            )}
            <div className="f-row">
              {page > 0 && (
                <a className="f-btn f-q" href={`${here}?tab=${p.tab}&page=${page - 1}#shelf`}>
                  Newer
                </a>
              )}
              {p.more && (
                <a className="f-btn f-q" href={`${here}?tab=${p.tab}&page=${page + 1}#shelf`}>
                  Older
                </a>
              )}
            </div>
          </section>
        </>
      )}
      {v.me && !mine && !example && <Safety key={p.handle} p={p} />}
    </SocialPage>
  );
}

const WHY = [
  ["harassment", "Harassment or threats"],
  ["hate", "Hate"],
  ["sexual", "Sexual content"],
  ["spam", "Spam"],
  ["other", "Something else"],
] as const;

function Safety({ p }: { p: ProfilePage }) {
  const { busy, error, change } = useChange();
  const [sent, setSent] = useState(false);
  const blocked = p.relation === "blocked";
  return (
    <section className="f-pad f-sec">
      <details className="s-safe">
        <summary>Block or report {p.name}</summary>
        <p>
          {blocked
            ? "Unblocking lets you find each other again. You won't become friends unless one of you asks."
            : "Blocking ends any friendship and hides your shelves from each other while you're both signed in. A shelf set to Everyone can still be opened by someone who is signed out."}
        </p>
        <button
          type="button"
          className="f-btn f-q"
          disabled={busy}
          onClick={() =>
            void change(() => changeBlock({ data: { handle: p.handle, on: !blocked } }))
          }
        >
          {blocked ? "Unblock" : "Block"} {p.name}
        </button>
        {sent ? (
          <p role="status">Report sent. {p.name} won't be told.</p>
        ) : (
          <form
            className="s-form"
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              void change(() =>
                sendReport({
                  data: {
                    handle: p.handle,
                    reason: String(f.get("reason")) as (typeof WHY)[number][0],
                    details: String(f.get("details")),
                  },
                }),
              ).then((ok) => ok && setSent(true));
            }}
          >
            <fieldset>
              <legend>Report {p.name}. What's wrong?</legend>
              {WHY.map(([value, words]) => (
                <label key={value} className="s-why">
                  <input type="radio" name="reason" value={value} required /> {words}
                </label>
              ))}
            </fieldset>
            <div className="f-field">
              <label htmlFor="details">Anything that helps, such as which review (optional)</label>
              <textarea id="details" name="details" maxLength={1000} rows={3} />
            </div>
            <div>
              <button type="submit" className="f-btn f-q" disabled={busy}>
                Send report
              </button>
            </div>
          </form>
        )}
        {error && (
          <p className="f-bad" role="alert">
            {error}
          </p>
        )}
      </details>
    </section>
  );
}

function FriendButton({ p, signedIn }: { p: ProfilePage; signedIn: boolean }) {
  const { busy, error, change } = useChange();
  if (!signedIn)
    return (
      <a className="f-btn" href="/join">
        Join to add {p.name}
      </a>
    );
  const go = (to: "ask" | "yes" | "no" | "remove") =>
    void change(() => changeFriend({ data: { handle: p.handle, to } }));
  return (
    <>
      {p.relation === "none" && (
        <button type="button" className="f-btn" disabled={busy} onClick={() => go("ask")}>
          Add friend
        </button>
      )}
      {p.relation === "asked" && (
        <button type="button" className="f-btn f-q" disabled={busy} onClick={() => go("remove")}>
          Take back friend request
        </button>
      )}
      {p.relation === "asked-you" && (
        <>
          <button type="button" className="f-btn" disabled={busy} onClick={() => go("yes")}>
            Accept friend request
          </button>
          <button type="button" className="f-btn f-q" disabled={busy} onClick={() => go("no")}>
            Decline
          </button>
        </>
      )}
      {p.relation === "friends" && (
        <button type="button" className="s-link" disabled={busy} onClick={() => go("remove")}>
          Remove friend
        </button>
      )}
      {error && (
        <p className="f-bad" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
