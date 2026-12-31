import { createFileRoute, notFound } from "@tanstack/react-router";
import { useState } from "react";
import {
  Covers,
  Entry,
  Face,
  HAND,
  Head,
  Icon,
  SocialPage,
  WorkCover,
  commonWords,
  day,
  themeHref,
  useChange,
  workHref,
} from "@/components/social";
import { exampleProfile } from "@/lib/social/example";
import { REASONS, listed, type Reason } from "@/lib/social/ideas";
import {
  changeBlock,
  changeFriend,
  getProfile,
  sendReport,
  viewer,
} from "@/lib/social/social.functions";
import type { ProfilePage } from "@/lib/social/store";

const TABS = [
  ["read", "Read"],
  ["reviews", "Thoughts"],
  ["reading", "Reading"],
  ["want", "Wants"],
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
        <Face of={p} size={112} />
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
          {p.match && !mine && <p>{commonWords(p.match)}.</p>}
        </div>
        {p.open && (
          <dl className="s-stats">
            {(
              [
                [p.stats.read, p.stats.read === 1 ? "book" : "books"],
                [p.stats.articles, p.stats.articles === 1 ? "article" : "articles"],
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
        <div className="f-pad s-profile">
          {(p.favorites.length > 0 || mine) && (
            <section className="s-fav">
              <Head>Favorites</Head>
              {p.favorites.length ? (
                <ul className="s-top4">
                  {p.favorites.map((e) => (
                    <li key={e.id}>
                      <a href={workHref(e)} aria-label={e.title} title={e.title}>
                        <WorkCover work={e} />
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="f-soft">Open a book you've read to make it one of your four.</p>
              )}
            </section>
          )}

          <aside>
            {p.themes.length > 0 && (
              <section>
                <Head>Reads about</Head>
                <ul className="s-bars">
                  {p.themes.map((t) => (
                    <li key={t.name}>
                      <a href={themeHref(t.name)}>
                        <span>{t.name}</span>
                        <i style={{ width: `${(t.n / p.themes[0]!.n) * 100}%` }} />
                        <span>{t.n}</span>
                      </a>
                    </li>
                  ))}
                </ul>
                {p.feelings.length > 0 && (
                  <p className="f-small f-soft">
                    Books mostly leave {mine ? "you" : "them"} feeling{" "}
                    {listed(p.feelings.map((f) => f.name))}.
                  </p>
                )}
              </section>
            )}
            {(p.gold.length > 0 || mine) && (
              <section>
                <Head href={mine ? "/friends" : undefined} more="Invite">
                  Gold books
                </Head>
                {p.gold.length > 0 && (
                  <ul className="b-stack">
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
                )}
                <p className="f-small f-soft">
                  {p.gold.length
                    ? "One for each friend who joined through an invite."
                    : "Invite a friend, and you both get one here when they log something."}
                </p>
              </section>
            )}
          </aside>

          <section id="shelf" className="s-shelf">
            <nav className="s-tabs" aria-label="Shelves">
              {TABS.map(([t, name]) => (
                <a
                  key={t}
                  href={`${here}?tab=${t}#shelf`}
                  aria-current={p.tab === t ? "page" : undefined}
                >
                  {t === "want" && mine ? "Want" : name}
                </a>
              ))}
            </nav>
            {!p.entries.length ? (
              <p className="f-soft">This shelf is empty.</p>
            ) : p.tab === "reviews" ? (
              <ul className="s-list">
                {p.entries.map((e) => (
                  <Entry key={e.id} entry={e} viewer={v} who={false} />
                ))}
              </ul>
            ) : (
              <Covers
                works={p.entries}
                under={(e) => (
                  <span className="f-small f-soft">
                    {e.readOn ? day(e.readOn) : e.author || e.site}
                    {e.passOn && (
                      <span className="s-pass" title="Would pass it on">
                        {" "}
                        <Icon d={HAND} />
                        <span className="sr-only">Would pass it on</span>
                      </span>
                    )}
                  </span>
                )}
              />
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
        </div>
      )}
      {v.me && !mine && !example && <Safety key={p.handle} p={p} />}
    </SocialPage>
  );
}

const WHY: Record<Reason, string> = {
  harassment: "Harassment or threats",
  hate: "Hate",
  sexual: "Sexual content",
  spam: "Spam",
  other: "Something else",
};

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
                    reason: String(f.get("reason")) as Reason,
                    details: String(f.get("details")),
                  },
                }),
              ).then((ok) => ok && setSent(true));
            }}
          >
            <fieldset>
              <legend>Report {p.name}. What's wrong?</legend>
              {REASONS.map((value) => (
                <label key={value} className="s-why">
                  <input type="radio" name="reason" value={value} required /> {WHY[value]}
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
