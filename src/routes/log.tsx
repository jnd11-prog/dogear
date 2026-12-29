import { createFileRoute } from "@tanstack/react-router";
import { LogForm, type LogStart } from "@/components/log-form";
import { JoinFirst, SocialPage } from "@/components/social";
import { viewer } from "@/lib/social/social.functions";

export const Route = createFileRoute("/log")({
  // ?title=…&author=…&cover=… fills the form, so any book on dogear can link here.
  validateSearch: (s: Record<string, unknown>): LogStart => ({
    ...(s["title"] ? { title: String(s["title"]).slice(0, 300) } : {}),
    ...(s["author"] ? { author: String(s["author"]).slice(0, 200) } : {}),
    ...(s["url"] ? { url: String(s["url"]).slice(0, 2000), kind: "article" as const } : {}),
    ...(Number.isInteger(s["cover"]) && Number(s["cover"]) > 0
      ? { cover: Number(s["cover"]) }
      : {}),
  }),
  loader: () => viewer(),
  head: () => ({ meta: [{ title: "Log a book or article on dogear" }] }),
  component: Log,
});

function Log() {
  const v = Route.useLoaderData();
  const start = Route.useSearch();
  return (
    <SocialPage viewer={v}>
      {!v.me ? (
        <JoinFirst
          viewer={v}
          title="Log what you read."
          why="Make a profile to rate books and articles and keep them on your shelf."
        />
      ) : (
        <>
          <section className="f-pad f-say">
            <h1>What did you read?</h1>
          </section>
          <section className="f-pad f-sec">
            <LogForm start={start} onSaved={(id) => window.location.assign(`/read/${id}`)} />
          </section>
        </>
      )}
    </SocialPage>
  );
}
