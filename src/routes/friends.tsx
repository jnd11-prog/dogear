import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { JoinFirst, SocialPage, useChange } from "@/components/social";
import { changeFriend, getFriends, newInviteCode } from "@/lib/social/social.functions";

export const Route = createFileRoute("/friends")({
  loader: () => getFriends(),
  head: () => ({ meta: [{ title: "Your friends on dogear" }] }),
  component: Friends,
});

function Friends() {
  const v = Route.useLoaderData();
  const { busy, error, change } = useChange();
  const [origin, setOrigin] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const d = v.data;
  if (!v.me || !d)
    return (
      <SocialPage viewer={v}>
        <JoinFirst
          viewer={v}
          title="Read with your friends."
          why="Make a profile first. Then you can invite people and add them by username."
        />
      </SocialPage>
    );
  const link = `${origin}/i/${v.me.inviteCode}`;
  const act = (handle: string, to: "ask" | "yes" | "no" | "remove") =>
    change(() => changeFriend({ data: { handle, to } }));

  async function share() {
    // Phones open their share sheet. Everywhere else the link is copied.
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches)
        await navigator.share({ title: "Join me on dogear", url: link });
      else {
        await navigator.clipboard.writeText(link);
        setNote("Copied. Send it to someone whose taste you trust.");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setNote("Select the link and copy it by hand.");
    }
  }

  return (
    <SocialPage viewer={v}>
      <section className="f-pad f-say">
        <h1>Read with your friends</h1>
        <div className="f-do">
          <p className="f-lead">
            Send this link to a friend. When they join and log something they've read, you each get
            a gold book on your shelf.
          </p>
          <div className="f-field s-wide">
            <label htmlFor="link">Your invite link</label>
            <input
              id="link"
              readOnly
              value={origin ? link : ""}
              onFocus={(e) => e.target.select()}
            />
          </div>
          <div className="f-row">
            <button type="button" className="f-btn" disabled={!origin} onClick={() => void share()}>
              Share the link
            </button>
            <button
              type="button"
              className="s-link"
              disabled={busy}
              onClick={() =>
                void change(() => newInviteCode()).then(
                  (c) => c && setNote("The old link has stopped working. This is the new one."),
                )
              }
            >
              Replace it
            </button>
          </div>
          <p className="f-small f-soft" role="status">
            {note ||
              "Anyone who opens it can become your friend, so send it only to people you know."}
          </p>
        </div>
      </section>

      <section className="f-pad f-sec">
        <h2>Add someone who's already here</h2>
        <form
          className="s-add"
          onSubmit={(e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const handle = String(new FormData(form).get("handle"));
            void act(handle, "ask").then((r) => {
              if (!r) return;
              form.reset();
              setNote(r === "friends" ? "You're friends now." : "Request sent.");
            });
          }}
        >
          <div className="f-field">
            <label htmlFor="handle">Username</label>
            <input
              id="handle"
              name="handle"
              required
              maxLength={21}
              autoCapitalize="none"
              autoComplete="off"
            />
          </div>
          <button type="submit" className="f-btn f-q" disabled={busy}>
            Add friend
          </button>
        </form>
        {error && (
          <p className="f-bad" role="alert">
            {error}
          </p>
        )}
      </section>

      {d.askedYou.length > 0 && (
        <section className="f-pad f-sec">
          <h2>Friend requests</h2>
          <ul className="s-people">
            {d.askedYou.map((p) => (
              <li key={p.handle}>
                <a href={`/u/${p.handle}`}>
                  <b>{p.name}</b> <span className="f-soft">@{p.handle}</span>
                </a>
                <button
                  type="button"
                  className="f-btn"
                  disabled={busy}
                  onClick={() => void act(p.handle, "yes")}
                >
                  Accept
                </button>
                <button
                  type="button"
                  className="f-btn f-q"
                  disabled={busy}
                  onClick={() => void act(p.handle, "no")}
                >
                  Decline
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="f-pad f-sec">
        <h2>{d.friends.length ? "Your friends" : "Your friends will be listed here"}</h2>
        {d.friends.length > 0 && (
          <ul className="s-people">
            {d.friends.map((p) => (
              <li key={p.handle}>
                <a href={`/u/${p.handle}`}>
                  <b>{p.name}</b> <span className="f-soft">@{p.handle}</span>
                </a>
                <span className="f-small f-soft">
                  {[
                    p.match
                      ? `${p.match.percent}% taste match`
                      : "Rate three of the same things to see your taste match",
                    p.brought && "joined through your link",
                  ]
                    .filter(Boolean)
                    .join(", ")}
                </span>
              </li>
            ))}
          </ul>
        )}
        {d.asked.length > 0 && (
          <p className="f-small f-soft">
            Waiting for an answer from {d.asked.map((p) => `@${p.handle}`).join(", ")}.
          </p>
        )}
      </section>
    </SocialPage>
  );
}
