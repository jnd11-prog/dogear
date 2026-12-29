import { createFileRoute } from "@tanstack/react-router";
import {
  CommunityTabs,
  Entry,
  JoinFirst,
  SocialPage,
  WorkCover,
  workHref,
} from "@/components/social";
import { getFeed } from "@/lib/social/social.functions";

export const Route = createFileRoute("/feed")({
  validateSearch: (s: Record<string, unknown>): { before?: string } => {
    const d = new Date(String(s["before"] ?? ""));
    return Number.isNaN(d.getTime()) ? {} : { before: d.toISOString() };
  },
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) => getFeed({ data: deps.before ?? null }),
  head: () => ({ meta: [{ title: "What your friends are reading, on dogear" }] }),
  component: Feed,
});

function Feed() {
  const v = Route.useLoaderData();
  const d = v.data;
  if (!v.me || !d)
    return (
      <SocialPage viewer={v}>
        <JoinFirst
          viewer={v}
          title="See what your friends are reading."
          why="Pick a username, add your friends, and what they read shows up here."
        />
      </SocialPage>
    );
  return (
    <SocialPage viewer={v}>
      <section className="f-pad f-say">
        <CommunityTabs here="/feed" />
        <h1>What your friends are reading</h1>
        <div className="f-do f-row">
          <a className="f-btn" href="/friends">
            {d.waiting
              ? `${d.waiting} friend ${d.waiting === 1 ? "request" : "requests"}`
              : d.friends
                ? "Your friends and invites"
                : "Invite a friend"}
          </a>
        </div>
      </section>

      {d.borrow.length > 0 && (
        <section className="f-pad f-sec">
          <h2>Borrow from your friends</h2>
          <p className="f-lead">They'd pass these on, and you haven't logged them.</p>
          <ul className="b-shelves b-stack">
            {d.borrow.map((w) => (
              <li key={w.workId}>
                <a
                  href={workHref(w)}
                  aria-label={`${w.title}, from ${w.from.join(", ")}`}
                  title={`${w.title}, from ${w.from.join(", ")}`}
                >
                  <WorkCover work={w} />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="f-pad f-sec">
        {d.feed.entries.length ? (
          <ul className="s-list">
            {d.feed.entries.map((e) => (
              <Entry key={e.id} entry={e} viewer={v} />
            ))}
          </ul>
        ) : (
          <p className="f-lead">
            {d.friends
              ? "Your friends haven't logged anything yet. Imported libraries don't show up here, only new entries."
              : "Dogear is better with a friend. You'll see the themes you share, and the books they'd pass on to you."}
          </p>
        )}
        {d.feed.more && (
          <div className="f-row">
            <a
              className="f-btn f-q"
              href={`/feed?before=${encodeURIComponent(d.feed.entries.at(-1)!.loggedAt)}`}
            >
              Older
            </a>
          </div>
        )}
      </section>
    </SocialPage>
  );
}
