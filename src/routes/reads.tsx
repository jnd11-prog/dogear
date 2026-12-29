import { createFileRoute } from "@tanstack/react-router";
import { CommunityTabs, Counts, Covers, Head, SocialPage, themeHref } from "@/components/social";
import { isTheme } from "@/lib/social/ideas";
import { getGreatReads } from "@/lib/social/social.functions";

export const Route = createFileRoute("/reads")({
  validateSearch: (s: Record<string, unknown>): { kind?: "article"; theme?: string } => ({
    ...(s["kind"] === "article" ? { kind: "article" as const } : {}),
    ...(isTheme(s["theme"]) ? { theme: s["theme"] } : {}),
  }),
  loaderDeps: ({ search }) => ({
    kind: search.kind ?? ("book" as const),
    theme: search.theme ?? null,
  }),
  loader: ({ deps }) => getGreatReads({ data: deps }),
  head: () => ({
    meta: [
      { title: "Great reads on dogear" },
      {
        name: "description",
        content: "Books and articles dogear readers would pass on to a friend, by theme.",
      },
    ],
  }),
  component: Reads,
});

function Reads() {
  const v = Route.useLoaderData();
  const { kind = "book", theme } = Route.useSearch();
  const { list, themes } = v.data ?? { list: [], themes: [] };
  const what = kind === "book" ? "Books" : "Articles";
  const all = kind === "book" ? "/reads" : "/reads?kind=article";
  return (
    <SocialPage viewer={v}>
      <section className="f-pad f-say">
        <CommunityTabs here="/reads" />
        <h1>{theme ? `${what} about ${theme}` : `${what} worth passing on`}</h1>
        <p className="f-lead">From public shelves and your friends.</p>
        <nav className="s-browse" aria-label="Books or articles">
          <span>Browse</span>
          <a href="/reads" aria-current={kind === "book" ? "page" : undefined}>
            Books
          </a>
          <a href="/reads?kind=article" aria-current={kind === "article" ? "page" : undefined}>
            Articles
          </a>
        </nav>
        {themes.length > 0 && (
          <nav className="s-browse" aria-label="Themes">
            <span>Theme</span>
            <a href={all} aria-current={theme ? undefined : "page"}>
              All
            </a>
            {themes.map((t) => (
              <a
                key={t.name}
                href={themeHref(t.name, kind)}
                aria-current={t.name === theme ? "page" : undefined}
              >
                {t.name}
              </a>
            ))}
          </nav>
        )}
      </section>
      <section className="f-pad f-sec">
        <Head>{theme ? `Filed under ${theme}` : "Most passed on"}</Head>
        {list.length ? (
          <Covers works={list} under={(w) => <Counts readers={w.readers} passOn={w.passOn} />} />
        ) : (
          <>
            <p className="f-lead">
              {!v.on
                ? "Accounts aren't on yet, so this list is empty."
                : theme
                  ? "This theme is still empty here. Log something and pick it to start the list."
                  : `This list starts when a reader says they'd pass ${kind === "book" ? "a book" : "an article"} on.`}
            </p>
            {v.on && (
              <div className="f-row">
                <a className="f-btn" href="/log">
                  Log something
                </a>
              </div>
            )}
          </>
        )}
      </section>
    </SocialPage>
  );
}
