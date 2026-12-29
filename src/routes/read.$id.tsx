import { createFileRoute, notFound } from "@tanstack/react-router";
import { LogForm } from "@/components/log-form";
import { Entry, SocialPage, Stars, WorkCover } from "@/components/social";
import { getWork } from "@/lib/social/social.functions";

export const Route = createFileRoute("/read/$id")({
  loader: async ({ params }) => {
    const id = Number(params.id);
    if (!/^\d{1,9}$/.test(params.id) || id < 1) throw notFound();
    const v = await getWork({ data: id });
    if (!v.data) throw notFound();
    return { ...v, data: v.data };
  },
  head: ({ loaderData }) => ({
    meta: [{ title: loaderData ? `${loaderData.data.work.title} on dogear` : "dogear" }],
  }),
  component: Read,
});

function Read() {
  const v = Route.useLoaderData();
  const { work: w, mine, average, rated, friends, reviews } = v.data;
  return (
    <SocialPage viewer={v}>
      <section className="f-pad s-work">
        <div className="b-wood s-stand">
          <WorkCover work={w} />
        </div>
        <div>
          <h1>{w.title}</h1>
          <p className="f-lead">{[w.author, w.year ?? w.site].filter(Boolean).join(", ")}</p>
          {average !== null && (
            <p className="s-score">
              <Stars rating={average} plain />
              <span>
                <b>{(average / 2).toFixed(1)}</b> out of 5, from {rated}{" "}
                {rated === 1 ? "rating" : "ratings"}
              </span>
            </p>
          )}
          {w.url && (
            <a
              className="f-btn f-q"
              href={w.url}
              target="_blank"
              rel="noopener noreferrer nofollow ugc"
            >
              Read it on {w.site}
            </a>
          )}
        </div>
      </section>

      <section className="f-pad f-sec">
        <h2>{mine ? "On your shelf" : "Add it to your shelf"}</h2>
        {v.me ? (
          <LogForm key={mine?.id ?? "new"} workId={w.workId} mine={mine} />
        ) : (
          <div className="f-row">
            <a className="f-btn" href="/join">
              Join or sign in
            </a>
          </div>
        )}
      </section>

      {friends.length > 0 && (
        <section className="f-pad f-sec">
          <h2>What your friends think</h2>
          <ul className="s-list">
            {friends.map((e) => (
              <Entry key={e.id} entry={e} viewer={v} what={false} />
            ))}
          </ul>
        </section>
      )}
      {reviews.length > 0 && (
        <section className="f-pad f-sec">
          <h2>Reviews</h2>
          <ul className="s-list">
            {reviews.map((e) => (
              <Entry key={e.id} entry={e} viewer={v} what={false} />
            ))}
          </ul>
        </section>
      )}
    </SocialPage>
  );
}
