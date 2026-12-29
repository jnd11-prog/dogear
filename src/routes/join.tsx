import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { SocialPage } from "@/components/social";
import { ProfileForm } from "@/components/profile-form";
import { auth } from "@/lib/social/client";
import { acceptInvite, getInviter, viewer } from "@/lib/social/social.functions";

export const Route = createFileRoute("/join")({
  validateSearch: (s: Record<string, unknown>): { invite?: string } =>
    s["invite"] ? { invite: String(s["invite"]).slice(0, 40) } : {},
  loaderDeps: ({ search }) => ({ invite: search.invite }),
  loader: async ({ deps }) =>
    deps.invite ? getInviter({ data: deps.invite }) : { ...(await viewer()), data: null },
  head: () => ({ meta: [{ title: "Join dogear" }] }),
  component: Join,
});

function Join() {
  const v = Route.useLoaderData();
  const { invite } = Route.useSearch();
  const router = useRouter();
  const from = v.data;

  if (!v.on)
    return (
      <SocialPage viewer={v}>
        <section className="f-pad f-say">
          <h1>Accounts aren't on yet.</h1>
          <div className="f-do">
            <a className="f-btn f-q" href="/u/example">
              See an example profile
            </a>
          </div>
        </section>
      </SocialPage>
    );

  if (v.me)
    return (
      <SocialPage viewer={v}>
        <section className="f-pad f-say">
          <h1>You're signed in as {v.me.name}.</h1>
          <div className="f-do">
            <a className="f-btn" href={invite ? `/i/${invite}` : `/u/${v.me.handle}`}>
              {invite ? "Answer the invite" : "Go to your profile"}
            </a>
          </div>
        </section>
      </SocialPage>
    );

  return (
    <SocialPage viewer={v}>
      <section className="f-pad f-say">
        <h1>
          {from
            ? `${from.name} saved you a spot on the shelf.`
            : "Keep a shelf your friends can see."}
        </h1>
        <div className="f-do">
          <p className="f-lead">
            Rate and review the books and articles you read, and see what your friends think of
            them. You can bring your Goodreads library with you.
          </p>
          <a href="/u/example">See an example profile</a>
        </div>
      </section>
      <section className="f-pad f-sec">
        {v.signedIn ? (
          <>
            <h2>Set up your profile</h2>
            <ProfileForm
              label="Make my profile"
              onSaved={async (me) => {
                // The profile is saved either way. A dead invite link shouldn't stop anyone here.
                if (invite && from)
                  await acceptInvite({ data: { code: invite, joined: true } }).catch(() => null);
                window.location.assign(`/import?welcome=${encodeURIComponent(me.handle)}`);
              }}
            />
          </>
        ) : (
          <SignIn onDone={() => void router.invalidate()} />
        )}
      </section>
    </SocialPage>
  );
}

function SignIn({ onDone }: { onDone: () => void }) {
  const [isNew, setIsNew] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email"));
    const password = String(f.get("password"));
    setBusy(true);
    setError("");
    try {
      const { error: bad } = isNew
        ? await auth.signUp.email({ email, password, name: "Reader" })
        : await auth.signIn.email({ email, password });
      if (!bad) return onDone();
      setError(
        bad.status === 429
          ? "Too many tries. Wait a minute, then try again."
          : bad.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" ||
              bad.code === "USER_ALREADY_EXISTS"
            ? "That email already has an account. Sign in instead."
            : bad.status === 401
              ? "That email and password don't match."
              : bad.status >= 500
                ? "Dogear couldn't sign you in just now. Try again in a minute."
                : (bad.message ?? "Check your email and password, then try again."),
      );
    } catch {
      setError("Dogear didn't answer. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="s-form" method="post" onSubmit={(e) => void submit(e)}>
      <fieldset className="f-choice">
        <legend className="sr-only">New here?</legend>
        {[true, false].map((n) => (
          <label key={String(n)}>
            <input
              type="radio"
              name="new"
              checked={isNew === n}
              onChange={() => {
                setIsNew(n);
                setError("");
              }}
            />
            {n ? "I'm new" : "I have an account"}
          </label>
        ))}
      </fieldset>
      <div className="s-two">
        <div className="f-field">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <div className="f-field">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            minLength={isNew ? 10 : 1}
            maxLength={128}
            autoComplete={isNew ? "new-password" : "current-password"}
            aria-describedby={isNew ? "password-help" : undefined}
            required
          />
          {isNew && (
            <p id="password-help" className="f-small f-soft">
              Use 10 characters or more, and save it somewhere. Dogear can't send password resets
              yet.
            </p>
          )}
        </div>
      </div>
      {error && (
        <p className="f-bad" role="alert">
          {error}
        </p>
      )}
      <div className="f-row">
        <button type="submit" className="f-btn" disabled={busy}>
          {busy ? "One moment…" : isNew ? "Continue" : "Sign in"}
        </button>
        <p className="f-small f-soft">
          Your email is only for signing in. Other readers never see it.
        </p>
      </div>
    </form>
  );
}
