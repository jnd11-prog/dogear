import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { SocialPage, useChange } from "@/components/social";
import { auth } from "@/lib/social/client";
import { acceptInvite, getInviter, join, viewer } from "@/lib/social/social.functions";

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
  const [key, setKey] = useState<string | null>(null);
  // The part of a sign-in link after the # never reaches the server's logs.
  useEffect(() => {
    if (window.location.hash.length > 1) setKey(window.location.hash.slice(1));
  }, []);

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

  if (key)
    return (
      <SocialPage viewer={v}>
        <section className="f-pad f-say">
          <h1>Welcome back.</h1>
          <LinkSignIn secret={key} />
        </section>
      </SocialPage>
    );

  return (
    <SocialPage viewer={v}>
      <section className="f-pad f-say">
        <h1>{from ? `${from.name} saved you a spot on the shelf.` : "Pick a username."}</h1>
        <Username
          onDone={async (handle) => {
            // The profile is saved either way. A dead invite link shouldn't stop anyone here.
            if (invite && from)
              await acceptInvite({ data: { code: invite, joined: true } }).catch(() => null);
            window.location.assign(`/u/${handle}`);
          }}
        />
      </section>
      {!v.signedIn && (
        <section className="f-pad f-sec">
          <details>
            <summary>I already have an account</summary>
            <p>
              Open your sign-in link on this device. It's in settings, wherever you're still signed
              in.
            </p>
            <p>If you joined with an email, sign in here.</p>
            <EmailSignIn onDone={() => void router.invalidate()} />
          </details>
        </section>
      )}
    </SocialPage>
  );
}

function Username({ onDone }: { onDone: (handle: string) => Promise<void> }) {
  const { busy, error, change } = useChange();
  const [leaving, setLeaving] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const handle = String(new FormData(e.currentTarget).get("handle"));
    const me = await change(() => join({ data: { handle } }));
    if (!me) return;
    setLeaving(true);
    await onDone(me.handle);
  }

  return (
    <form className="s-form" method="post" onSubmit={(e) => void submit(e)}>
      <div className="f-field">
        <label htmlFor="handle">Username</label>
        <input
          id="handle"
          name="handle"
          maxLength={21}
          required
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          aria-describedby={error ? "handle-bad" : undefined}
        />
      </div>
      {error && (
        <p id="handle-bad" className="f-bad" role="alert">
          {error}
        </p>
      )}
      <div className="f-row">
        <button type="submit" className="f-btn" disabled={busy || leaving}>
          {busy || leaving ? "One moment…" : "Join"}
        </button>
      </div>
    </form>
  );
}

const SLOW_DOWN = "Too many tries. Wait a minute, then try again.";
const OFFLINE = "Dogear didn't answer. Check your connection and try again.";

function LinkSignIn({ secret }: { secret: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function open() {
    setBusy(true);
    setError("");
    const dot = secret.indexOf(".");
    try {
      const { error: bad } = await auth.signIn.email({
        email: `${secret.slice(0, dot)}@reader.invalid`,
        password: secret.slice(dot + 1),
      });
      if (!bad) return window.location.replace("/feed");
      setError(
        bad.status === 429
          ? SLOW_DOWN
          : bad.status >= 500
            ? "Dogear couldn't sign you in just now. Try again in a minute."
            : "This link doesn't work anymore. Get a new one from settings on a device where you're still signed in.",
      );
    } catch {
      setError(OFFLINE);
    }
    setBusy(false);
  }

  return (
    <div className="f-do">
      <div className="f-row">
        <button type="button" className="f-btn" disabled={busy} onClick={() => void open()}>
          {busy ? "One moment…" : "Sign in on this device"}
        </button>
      </div>
      {error && (
        <p className="f-bad" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function EmailSignIn({ onDone }: { onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      const { error: bad } = await auth.signIn.email({
        email: String(f.get("email")),
        password: String(f.get("password")),
      });
      if (!bad) return onDone();
      setError(
        bad.status === 429
          ? SLOW_DOWN
          : bad.status >= 500
            ? "Dogear couldn't sign you in just now. Try again in a minute."
            : "That email and password don't match.",
      );
    } catch {
      setError(OFFLINE);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="s-form" method="post" onSubmit={(e) => void submit(e)}>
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
            maxLength={128}
            autoComplete="current-password"
            required
          />
        </div>
      </div>
      {error && (
        <p className="f-bad" role="alert">
          {error}
        </p>
      )}
      <div className="f-row">
        <button type="submit" className="f-btn f-q" disabled={busy}>
          {busy ? "One moment…" : "Sign in"}
        </button>
      </div>
    </form>
  );
}
