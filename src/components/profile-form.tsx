import { useState, type FormEvent } from "react";
import { useChange } from "@/components/social";
import { saveProfile } from "@/lib/social/social.functions";
import type { Me, Visibility } from "@/lib/social/store";

const SEEN: [Visibility, string, string][] = [
  ["friends", "Friends only", "Friends see your shelf and thoughts. Everyone else sees your name."],
  [
    "public",
    "Everyone",
    "Anyone on the web can see your shelf and thoughts, and new thoughts can appear on the front page.",
  ],
  ["private", "Only me", "Your profile is hidden, and new people can't add you."],
];

export function ProfileForm({
  me,
  label,
  onSaved,
}: {
  me?: Me;
  label: string;
  onSaved?: (me: Me) => void | Promise<void>;
}) {
  const [seen, setSeen] = useState<Visibility>(me?.visibility ?? "friends");
  const [saved, setSaved] = useState(false);
  const { busy, error, change } = useChange();

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const next = await change(() =>
      saveProfile({
        data: {
          name: String(f.get("name")),
          handle: String(f.get("handle")),
          bio: String(f.get("bio")),
          visibility: seen,
        },
      }),
    );
    if (!next) return;
    setSaved(true);
    await onSaved?.(next);
  }

  return (
    <form className="s-form" onSubmit={(e) => void submit(e)} onChange={() => setSaved(false)}>
      <div className="s-two">
        <div className="f-field">
          <label htmlFor="name">Name</label>
          <input id="name" name="name" maxLength={60} required defaultValue={me?.name} />
        </div>
        <div className="f-field">
          <label htmlFor="handle">Username</label>
          <input
            id="handle"
            name="handle"
            maxLength={21}
            required
            autoCapitalize="none"
            autoComplete="off"
            spellCheck={false}
            defaultValue={me?.handle}
          />
        </div>
      </div>
      <div className="f-field">
        <label htmlFor="bio">About you (optional)</label>
        <textarea id="bio" name="bio" rows={2} maxLength={300} defaultValue={me?.bio} />
      </div>
      <fieldset className="s-seen">
        <legend>Who can see your shelf?</legend>
        {SEEN.map(([v, name, what]) => (
          <label key={v}>
            <input
              type="radio"
              name="visibility"
              checked={seen === v}
              onChange={() => setSeen(v)}
            />
            <span>
              <b>{name}</b>
              <br />
              <span className="f-small f-soft">{what}</span>
            </span>
          </label>
        ))}
      </fieldset>
      {error && (
        <p className="f-bad" role="alert">
          {error}
        </p>
      )}
      <div className="f-row">
        <button type="submit" className="f-btn" disabled={busy}>
          {busy ? "Saving…" : label}
        </button>
        <span role="status">{saved && !error ? "Saved." : ""}</span>
      </div>
    </form>
  );
}
