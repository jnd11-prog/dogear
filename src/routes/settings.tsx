import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ProfileForm } from "@/components/profile-form";
import { JoinFirst, SocialPage, useChange } from "@/components/social";
import { auth } from "@/lib/social/client";
import {
  changeBlock,
  deleteProfile,
  exportProfile,
  getSettings,
  newSignInLink,
} from "@/lib/social/social.functions";

export const Route = createFileRoute("/settings")({
  loader: () => getSettings(),
  head: () => ({ meta: [{ title: "Your dogear settings" }] }),
  component: Settings,
});

function Settings() {
  const v = Route.useLoaderData();
  const { busy, error, setError, change } = useChange();
  const [deleting, setDeleting] = useState(false);
  const [link, setLink] = useState("");
  const [copied, setCopied] = useState("");
  const [leaving, setLeaving] = useState(false);
  if (!v.me)
    return (
      <SocialPage viewer={v}>
        <JoinFirst viewer={v} title="Settings" why="Sign in to change your profile." />
      </SocialPage>
    );
  const { me } = v;
  const blocked = v.data?.blocked ?? [];
  const hasEmail = v.data?.hasEmail ?? true;

  async function makeLink() {
    const key = await change(() => newSignInLink());
    if (key) setLink(`${window.location.origin}/join#${key}`);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied("Copied.");
    } catch {
      setCopied("Select the link and copy it by hand.");
    }
  }

  // Without an email, the link is the only way back in, so say so before the last way out closes.
  function signOut() {
    if (!hasEmail && !leaving) return setLeaving(true);
    void auth.signOut().finally(() => window.location.assign("/"));
  }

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

  async function remove(typed: string) {
    setDeleting(true);
    if (!hasEmail) {
      if (await change(() => deleteProfile({ data: { handle: typed } }))) {
        await auth.signOut().catch(() => null);
        return window.location.assign("/");
      }
      return setDeleting(false);
    }
    setError("");
    const { error: bad } = await auth
      .deleteUser({ password: typed })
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
      {!hasEmail && (
        <section className="f-pad f-sec">
          <h2>Your sign-in link</h2>
          <p>
            Use this link to sign in on another device, or if you ever get signed out. Keep it
            private, because anyone who has it can open your account.
          </p>
          {link ? (
            <>
              <div className="f-field s-wide">
                <label htmlFor="signin">Save this somewhere safe. You'll only see it once.</label>
                <input id="signin" readOnly value={link} onFocus={(e) => e.target.select()} />
              </div>
              <div className="f-row">
                <button type="button" className="f-btn" onClick={() => void copy()}>
                  Copy the link
                </button>
                <span role="status">{copied}</span>
              </div>
            </>
          ) : (
            <>
              <div className="f-row">
                <button
                  type="button"
                  className="f-btn"
                  disabled={busy}
                  onClick={() => void makeLink()}
                >
                  Get my sign-in link
                </button>
              </div>
              <p className="f-small f-soft">A new link replaces any link you got before.</p>
            </>
          )}
        </section>
      )}
      <section className="f-pad f-sec">
        <h2>Your account</h2>
        <div className="f-row">
          <button type="button" className="f-btn f-q" onClick={signOut}>
            {leaving ? "Sign out anyway" : "Sign out"}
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
        {leaving && (
          <p role="alert">
            You'll need your sign-in link to get back in. Save it above before you sign out.
          </p>
        )}
        <p className="f-small">
          <a href="/privacy">What dogear keeps about you</a>
        </p>
        <details>
          <summary>Delete my account</summary>
          <form
            className="s-add"
            onSubmit={(e) => {
              e.preventDefault();
              void remove(String(new FormData(e.currentTarget).get("confirm")));
            }}
          >
            <div className="f-field">
              <label htmlFor="confirm">
                This deletes your profile, shelf, reviews and friends for good. Enter your{" "}
                {hasEmail ? "password" : "username"} to go ahead.
              </label>
              <input
                id="confirm"
                name="confirm"
                type={hasEmail ? "password" : "text"}
                autoComplete={hasEmail ? "current-password" : "off"}
                autoCapitalize="none"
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
      {blocked.length > 0 && (
        <section className="f-pad f-sec">
          <h2>Readers you blocked</h2>
          <ul className="s-people">
            {blocked.map((p) => (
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
