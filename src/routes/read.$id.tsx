import { createFileRoute, notFound } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { LogForm } from "@/components/log-form";
import { Entry, SocialPage, Themes, WorkCover, themeHref, workHref } from "@/components/social";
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
      <section className="f-pad s-work">
        <div className="b-shelves s-stand">
          <WorkCover work={w} />
        </div>
        <div>
          <h1>{w.title}</h1>
          <p className="f-lead">{[w.author, w.year ?? w.site].filter(Boolean).join(", ")}</p>
          {themes.length > 0 && <Themes themes={themes.slice(0, 5)} kind={w.kind} />}
          {(readers > 0 || feelings.length > 0) && (
            <p className="f-small f-soft">
              {[
                readers > 0 && `${readers} ${readers === 1 ? "reader" : "readers"}`,
                passOn > 0 && `${passOn} would pass it on`,
                feelings.length > 0 && `felt ${listed(feelings.slice(0, 3).map((f) => f.name))}`,
              ]
                .filter(Boolean)
                .join(", ")}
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
          <h2>
            More about <a href={themeHref(more.theme, w.kind)}>{more.theme}</a>
          </h2>
          <ul className="b-shelves b-stack">
            {more.works.map((m) => (
              <li key={m.workId}>
                <a href={workHref(m)} aria-label={m.title} title={m.title}>
                  <WorkCover work={m} />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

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
          <h2>What other readers think</h2>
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
