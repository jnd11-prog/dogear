import { createFileRoute, notFound } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { LogForm } from "@/components/log-form";
import {
  Counts,
  Covers,
  Entry,
  Head,
  SocialPage,
  Themes,
  WorkCover,
  themeHref,
} from "@/components/social";
import { WordSheet } from "@/components/word-sheet";
import { listed } from "@/lib/social/ideas";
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
  const { work: w, mine, readers, passOn, themes, feelings, friends, reviews, more } = v.data;
  // What you said is shown first. The form opens when you ask to change it, or come from "Edit".
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (window.location.hash === "#edit") setEditing(true);
  }, []);
  return (
    <SocialPage viewer={v}>
      <div className="s-back">
        <WordSheet text={w.title} />
      </div>
      <section className="f-pad s-work">
        <div className="s-stand">
          <WorkCover work={w} />
        </div>
        <div>
          <h1>
            {w.title} {w.year && <span>{w.year}</span>}
          </h1>
          <p className="f-lead">{w.author || w.site}</p>
          <Counts readers={readers} passOn={passOn} />
          {themes.length > 0 && <Themes themes={themes.slice(0, 5)} kind={w.kind} />}
          {feelings.length > 0 && (
            <p className="f-small f-soft">
              Left readers feeling {listed(feelings.slice(0, 3).map((f) => f.name))}.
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
        <Head>{mine ? "On your shelf" : "Add it to your shelf"}</Head>
        {mine && !editing ? (
          <>
            <ul className="s-list">
              <Entry entry={mine} viewer={v} what={false} />
            </ul>
            <div className="f-row">
              <button type="button" className="f-btn f-q" onClick={() => setEditing(true)}>
                {mine.status === "read" ? "Edit" : "Update"}
              </button>
              <a className="f-btn f-q" href="/log">
                Log something else
              </a>
            </div>
          </>
        ) : v.me ? (
          <LogForm
            key={mine?.id ?? "new"}
            workId={w.workId}
            mine={mine}
            onSaved={() => setEditing(false)}
            about={w.title}
            popular={themes.map((t) => t.name)}
          />
        ) : (
          <div className="f-row">
            <a className="f-btn" href="/join">
              Join or sign in
            </a>
          </div>
        )}
      </section>

      {more && (
        <section className="f-pad f-sec">
          <Head href={themeHref(more.theme, w.kind)}>More about {more.theme}</Head>
          <Covers works={more.works.slice(0, 6)} />
        </section>
      )}

      {friends.length > 0 && (
        <section className="f-pad f-sec">
          <Head>What your friends think</Head>
          <ul className="s-list">
            {friends.map((e) => (
              <Entry key={e.id} entry={e} viewer={v} what={false} />
            ))}
          </ul>
        </section>
      )}
      {reviews.length > 0 && (
        <section className="f-pad f-sec">
          <Head>What other readers think</Head>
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
