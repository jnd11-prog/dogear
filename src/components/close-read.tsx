import { Fragment, useMemo, useRef, useState, type CSSProperties } from "react";
import type { Reading } from "@/lib/close-read.functions";
import { pauses, repeats } from "../../shared/text-marks.mjs";
import "../close-read.css";

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Opens on the best finding, then walks through the reader's own text one highlight at a time. */
export function CloseRead({ text, reading }: { text: string; reading: Reading }) {
  const { patterns, themes, measure: m } = reading;
  const [at, setAt] = useState(0);
  const [only, setOnly] = useState<string | null>(null);
  const [show, setShow] = useState({ pauses: true, repeats: true });
  const page = useRef<HTMLParagraphElement>(null);
  const color = (theme: string) => `c-hue-${themes.findIndex((t) => t.name === theme) + 1}`;
  const best = patterns[reading.opens]!;
  const now = patterns[at]!;
  const tour = patterns.map((_, i) => i).filter((i) => !only || patterns[i]!.theme === only);
  const step = tour.indexOf(at);

  const go = (i: number) => {
    setAt(i);
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    page.current
      ?.querySelector(`[data-note="${i}"]`)
      ?.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" });
  };
  const pick = (theme: string) => {
    const next = only === theme ? null : theme;
    setOnly(next);
    if (next && now.theme !== next) setAt(patterns.findIndex((p) => p.theme === next));
  };

  // Small marks that sit inside or outside the highlights: a pause, or a word that comes back.
  const small = useMemo(
    () =>
      [
        ...pauses(text).map(([from, to]) => ({ from, to, kind: "pauses" as const })),
        ...repeats(
          text,
          m.repeated.map((r) => r.word),
        ).map(([from, to]) => ({ from, to, kind: "repeats" as const })),
      ].sort((a, b) => a.from - b.from),
    [text, m.repeated],
  );
  /** The reader's characters from `from` to `to`, unchanged, with the small marks around them. */
  const raw = (from: number, to: number) => {
    const out = [];
    let done = from;
    for (const s of small) {
      if (s.from < done || s.to > to || !show[s.kind]) continue;
      out.push(text.slice(done, s.from));
      const piece = text.slice(s.from, s.to);
      const kind = s.kind === "repeats" ? "c-again" : piece.includes("\n") ? "c-break" : "c-pause";
      out.push(
        <span key={s.from} className={kind}>
          {piece}
        </span>,
      );
      done = s.to;
    }
    out.push(text.slice(done, to));
    return out;
  };
  const pieces = useMemo(() => {
    const marks = patterns
      .flatMap((p, i) => p.marks.map(([from, to]) => ({ from, to, i })))
      .sort((a, b) => a.from - b.from);
    let last = 0;
    return marks.map((x) => {
      const after = last;
      last = x.to;
      return { ...x, after };
    });
  }, [patterns]);
  /** A dot sits at the middle of its passage and grows with it. */
  const dot = (from: number, to: number) =>
    ({
      "--at": (from + to) / 2 / text.length,
      "--d": `${Math.min(56, 28 + (to - from) / 3)}px`,
    }) as CSSProperties;

  return (
    <article className="c-read b-paper">
      <p className="c-small">Your writing, read closely</p>
      <h2>{reading.headline}</h2>
      {reading.thesis && (
        <p className="c-thesis">
          Although {reading.thesis.opener} <span>{reading.thesis.they}</span> about this text, I{" "}
          {reading.thesis.opener === "I used to think" ? "now think" : "say"}{" "}
          <mark>{reading.thesis.say}</mark> because <span>{reading.thesis.because}</span>. This
          matters because <span>{reading.thesis.matters}</span>.
        </p>
      )}

      <section className={`c-best ${color(best.theme)}`}>
        <p className="c-small">The line to look at twice</p>
        <blockquote>
          <mark>{best.wrote}</mark>
        </blockquote>
        <h3>{best.point}</h3>
        <p>{best.note}</p>
      </section>

      <h3 className="c-rule">Now walk through it</h3>
      <p className="c-small">
        Tap a highlight to see what it’s doing. Pick a theme to see only that one.
      </p>
      <div className="c-chips">
        {themes.map((t) => (
          <button
            key={t.name}
            type="button"
            className={color(t.name)}
            aria-pressed={only === t.name}
            onClick={() => pick(t.name)}
          >
            <i aria-hidden="true" />
            {t.name} <b>{t.passages}</b>
          </button>
        ))}
        {m.pauses > 0 && (
          <button
            type="button"
            aria-pressed={show.pauses}
            onClick={() => setShow((s) => ({ ...s, pauses: !s.pauses }))}
          >
            <span className="c-pause">—</span> pauses <b>{m.pauses}</b>
          </button>
        )}
        {m.repeated.length > 0 && (
          <button
            type="button"
            aria-pressed={show.repeats}
            onClick={() => setShow((s) => ({ ...s, repeats: !s.repeats }))}
          >
            <span className="c-again">repeated words</span> <b>{m.repeated.length}</b>
          </button>
        )}
      </div>

      <div className="c-walk">
        <p className="c-text" ref={page}>
          {pieces.map((x) => {
            const p = patterns[x.i]!;
            const off = only !== null && p.theme !== only;
            return (
              <Fragment key={x.from}>
                {raw(x.after, x.from)}
                {off ? (
                  raw(x.from, x.to)
                ) : (
                  <mark
                    role="button"
                    tabIndex={0}
                    data-note={x.i}
                    aria-current={at === x.i}
                    className={`${color(p.theme)} ${at === x.i ? "c-on" : ""}`}
                    onClick={() => setAt(x.i)}
                    onKeyDown={(e) => {
                      if (e.key !== "Enter" && e.key !== " ") return;
                      e.preventDefault();
                      setAt(x.i);
                    }}
                  >
                    {raw(x.from, x.to)}
                  </mark>
                )}
              </Fragment>
            );
          })}
          {raw(pieces.at(-1)?.to ?? 0, text.length)}
        </p>

        <div className={`c-card ${color(now.theme)}`}>
          <div aria-live="polite" key={at}>
            <p className="c-small">
              {now.device}, coded as {now.theme}
            </p>
            <h4>{now.point}</h4>
            <p>{now.note}</p>
            {now.instead && (
              <dl>
                <dt>You wrote</dt>
                <dd>
                  <mark>{now.wrote}</mark>
                </dd>
                <dt>The plain way</dt>
                <dd>{now.instead}</dd>
              </dl>
            )}
          </div>
          <nav aria-label="Notes">
            <button type="button" disabled={step <= 0} onClick={() => go(tour[step - 1]!)}>
              back
            </button>
            <span>
              {step + 1} of {tour.length}
            </span>
            <button
              type="button"
              disabled={step >= tour.length - 1}
              onClick={() => go(tour[step + 1]!)}
            >
              next
            </button>
          </nav>
        </div>
      </div>

      <h3 className="c-rule">Where each theme shows up</h3>
      <p className="c-small">
        Each line runs from your first word to your last. A bigger dot is a longer passage. Tap one
        to go there.
      </p>
      <ul className="c-lanes">
        {themes.map((t) => (
          <li key={t.name} className={color(t.name)}>
            <p>
              <b>{t.name}</b> <span>{t.means}</span>
            </p>
            <div className="c-lane">
              {pieces
                .filter((x) => patterns[x.i]!.theme === t.name)
                .map((x) => (
                  <button
                    key={x.from}
                    type="button"
                    title={text.slice(x.from, x.to)}
                    aria-label={`Go to “${text.slice(x.from, x.to)}”`}
                    style={dot(x.from, x.to)}
                    onClick={() => {
                      setOnly(null);
                      go(x.i);
                    }}
                  />
                ))}
            </div>
            <p className="c-small">
              {plural(t.passages, "passage")}, in {t.sentences} of {plural(m.sentences, "sentence")}
            </p>
          </li>
        ))}
      </ul>

      {reading.question && (
        <section className="c-ask">
          <p className="c-small">What the piece leaves unanswered</p>
          <p>{reading.question}</p>
        </section>
      )}
      <p className="c-small c-end">
        An AI wrote this reading and chose the themes. It hasn’t lived your life, so use it to see
        your patterns and for fun, and trust your own judgment over it. dogear checks that every
        highlight is in your text and does the counting: {plural(m.words, "word")},{" "}
        {plural(m.sentences, "sentence")}
        {m.repeated.length > 0 &&
          `, and words that come back (${m.repeated.map((r) => `${r.word} ${r.count}`).join(", ")})`}
        .
      </p>
    </article>
  );
}

/** Shown in place of a reading when the writer may be in danger. */
export function Care() {
  return (
    <div className="c-read b-paper" role="status">
      <h2>We left this one unmarked</h2>
      <p>
        It sounds like you could be carrying something heavy. If you might hurt yourself, or you
        aren’t safe, please talk to someone now. In the US you can call or text{" "}
        <a href="tel:988">988</a> at any hour.{" "}
        <a href="https://findahelpline.com">Find a Helpline</a> lists free lines in other countries.
      </p>
    </div>
  );
}
