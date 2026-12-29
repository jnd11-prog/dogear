import { createFileRoute } from "@tanstack/react-router";
import { SocialPage, useChange } from "@/components/social";
import { acceptInvite, getInviter } from "@/lib/social/social.functions";

export const Route = createFileRoute("/i/$code")({
  loader: ({ params }) => getInviter({ data: params.code.slice(0, 40) }),
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData?.data
          ? `${loaderData.data.name} invited you to dogear`
          : "An invite to dogear",
      },
      { name: "description", content: "Rate and review books and articles with your friends." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Invite,
});

function Invite() {
  const v = Route.useLoaderData();
  const { code } = Route.useParams();
  const { busy, error, change } = useChange();
  const from = v.data;
  if (!from)
    return (
      <SocialPage viewer={v}>
        <section className="f-pad f-say">
          <h1>This invite link doesn't work anymore.</h1>
          <div className="f-do">
            <p className="f-lead">Ask your friend for a new one.</p>
          </div>
        </section>
      </SocialPage>
    );
  const own = v.me?.handle === from.handle;
  return (
    <SocialPage viewer={v}>
      <section className="f-pad f-say">
        <h1>{own ? "This is your invite link." : `${from.name} wants to read with you.`}</h1>
        <div className="f-do">
          {own ? (
            <p className="f-lead">Send it to a friend, and they'll see your name here.</p>
          ) : (
            <>
              <p className="f-lead">
                Dogear is a shelf for the books and articles you read, with ratings and reviews from
                your friends. Once you're friends, you'll see each other's shelves.
              </p>
              <div className="f-row">
                {v.me ? (
                  <button
                    type="button"
                    className="f-btn"
                    disabled={busy}
                    onClick={() =>
                      void change(() => acceptInvite({ data: { code, joined: false } })).then(
                        (p) => p && window.location.assign(`/u/${p.handle}`),
                      )
                    }
                  >
                    Become friends
                  </button>
                ) : (
                  <a className="f-btn" href={`/join?invite=${encodeURIComponent(code)}`}>
                    Join {from.name}
                  </a>
                )}
                <a className="f-btn f-q" href="/u/example">
                  See an example profile
                </a>
              </div>
              {error && (
                <p className="f-bad" role="alert">
                  {error}
                </p>
              )}
            </>
          )}
        </div>
      </section>
    </SocialPage>
  );
}
