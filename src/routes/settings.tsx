import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ProfileForm } from "@/components/profile-form";
import { JoinFirst, SocialPage, useChange } from "@/components/social";
import { auth } from "@/lib/social/client";
import { changeBlock, exportProfile, getBlocked } from "@/lib/social/social.functions";

export const Route = createFileRoute("/settings")({
  loader: () => getBlocked(),
  head: () => ({ meta: [{ title: "Your dogear settings" }] }),
  component: Settings,
});

function Settings() {
  const v = Route.useLoaderData();
  const { busy, error, setError, change } = useChange();
  const [deleting, setDeleting] = useState(false);
  if (!v.me)
    return (
      <SocialPage viewer={v}>
        <JoinFirst viewer={v} title="Settings" why="Sign in to change your profile." />
      </SocialPage>
    );
  const { me } = v;

  async function download() {
    const all = await change(() => exportProfile());
    if (!all) return;
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(all, null, 2)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `dogear-${me.handle}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function remove(password: string) {
    setDeleting(true);
    setError("");
    const { error: bad } = await auth
      .deleteUser({ password })
      .catch(() => ({ error: { status: 500 } }));
    if (!bad) return window.location.assign("/");
    setDeleting(false);
    setError(
      bad.status < 500
        ? "That password isn't right, so your account is still here."
        : "Dogear couldn't delete your account just now. Try again in a minute.",
    );
  }

  return (
    <SocialPage viewer={v}>
      <section className="f-pad f-say">
        <h1>Settings</h1>
      </section>
      <section className="f-pad f-sec">
        <ProfileForm me={me} label="Save changes" />
      </section>
      <section className="f-pad f-sec">
        <h2>Your account</h2>
        <div className="f-row">
          <button
            type="button"
            className="f-btn f-q"
            onClick={() => void auth.signOut().finally(() => window.location.assign("/"))}
          >
            Sign out
          </button>
          <button
            type="button"
            className="f-btn f-q"
            disabled={busy}
            onClick={() => void download()}
          >
            Download everything
          </button>
          <a className="f-btn f-q" href="/import">
            Import from Goodreads
          </a>
        </div>
        <p className="f-small">
          <a href="/privacy">What dogear keeps about you</a>
        </p>
        <details>
          <summary>Delete my account</summary>
          <form
            className="s-add"
            onSubmit={(e) => {
              e.preventDefault();
              void remove(String(new FormData(e.currentTarget).get("password")));
            }}
          >
            <div className="f-field">
              <label htmlFor="password">
                This deletes your profile, shelf, reviews and friends for good. Enter your password
                to go ahead.
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
              />
            </div>
            <button type="submit" className="f-btn" disabled={deleting}>
              {deleting ? "Deleting…" : "Delete everything"}
            </button>
          </form>
        </details>
        {error && (
          <p className="f-bad" role="alert">
            {error}
          </p>
        )}
      </section>
      {v.data && v.data.length > 0 && (
        <section className="f-pad f-sec">
          <h2>Readers you blocked</h2>
          <ul className="s-people">
            {v.data.map((p) => (
              <li key={p.handle}>
                <a href={`/u/${p.handle}`}>
                  <b>{p.name}</b> <span className="f-soft">@{p.handle}</span>
                </a>
                <button
                  type="button"
                  className="f-btn f-q"
                  disabled={busy}
                  onClick={() =>
                    void change(() => changeBlock({ data: { handle: p.handle, on: false } }))
                  }
                >
                  Unblock
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </SocialPage>
  );
}
