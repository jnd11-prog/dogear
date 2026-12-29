import { createFileRoute } from "@tanstack/react-router";
import { SocialPage, Stars, WorkCover, workHref } from "@/components/social";
import { getGreatReads } from "@/lib/social/social.functions";

export const Route = createFileRoute("/reads")({
  validateSearch: (s: Record<string, unknown>): { kind?: "article" } =>
    s["kind"] === "article" ? { kind: "article" } : {},
  loaderDeps: ({ search }) => ({ kind: search.kind ?? ("book" as const) }),
  loader: ({ deps }) => getGreatReads({ data: deps.kind }),
  head: () => ({
    meta: [
      { title: "Great reads on dogear" },
      { name: "description", content: "The books and articles dogear readers rate highest." },
    ],
  }),
  component: Reads,
});

function Reads() {
  const v = Route.useLoaderData();
  const { kind = "book" } = Route.useSearch();
  const list = v.data ?? [];
  return (
    <SocialPage viewer={v}>
      <section className="f-pad f-say">
        <h1>Great reads</h1>
        <div className="f-do">
          <p className="f-lead">
            The highest-rated {kind === "book" ? "books" : "articles and essays"} on dogear, from
            public shelves and your friends.
          </p>
          <nav className="s-tabs" aria-label="Kind of read">
            <a href="/reads" aria-current={kind === "book" ? "page" : undefined}>
              Books
            </a>
            <a href="/reads?kind=article" aria-current={kind === "article" ? "page" : undefined}>
              Articles
            </a>
          </nav>
        </div>
      </section>
      <section className="f-pad f-sec">
        {list.length ? (
          <ol className="s-great">
            {list.map((w) => (
              <li key={w.workId}>
                <a href={workHref(w)}>
                  <WorkCover work={w} />
                  <b>{w.title}</b>
                </a>
                <span className="f-small f-soft">{w.author || w.site}</span>
                <span className="f-row f-small">
                  <Stars rating={w.average} plain />
                  {(w.average / 2).toFixed(1)} ({w.rated})
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <>
            <p className="f-lead">
              {v.on
                ? `This list starts when someone rates ${kind === "book" ? "a book" : "an article"} three and a half stars or more on a shelf you can see.`
                : "Accounts aren't on yet, so there are no ratings to show."}
            </p>
            {v.on && (
              <div className="f-row">
                <a className="f-btn" href="/log">
                  Log a great read
                </a>
              </div>
            )}
          </>
        )}
      </section>
    </SocialPage>
  );
}
