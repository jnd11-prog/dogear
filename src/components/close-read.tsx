import { Fragment, useMemo, useState } from "react";
import type { Reading } from "@/lib/close-read.functions";
import { pauses, repeats } from "../../shared/text-marks.mjs";
import "../close-read.css";

const passages = (n: number) => `${n} ${n === 1 ? "passage" : "passages"}`;

/** The reader's own text with every pattern marked, notes in the margin, and the themes counted. */
export function CloseRead({ text, reading }: { text: string; reading: Reading }) {
  const [active, setActive] = useState<number | null>(null);
  const { patterns, themes, measure: m } = reading;
  const color = (theme: string) => `c-hue-${themes.findIndex((t) => t.name === theme) + 1}`;
  const [show, setShow] = useState({ pauses: true, repeats: true });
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
    let at = from;
    for (const s of small) {
      if (s.from < at || s.to > to || !show[s.kind]) continue;
      out.push(text.slice(at, s.from));
      const piece = text.slice(s.from, s.to);
      const kind = s.kind === "repeats" ? "c-again" : piece.includes("\n") ? "c-break" : "c-pause";
      out.push(
        <span key={s.from} className={kind}>
          {piece}
        </span>,
      );
      at = s.to;
    }
    out.push(text.slice(at, to));
    return out;
  };
  const pieces = useMemo(() => {
    const marks = patterns
      .flatMap((p, i) => p.marks.map(([from, to]) => ({ from, to, i })))
      .sort((a, b) => a.from - b.from);
    let at = 0;
    return marks.map((x) => {
      const after = at;
      at = x.to;
      return { ...x, after };
    });
  }, [patterns]);
  const most = Math.max(...themes.map((t) => t.passages));
  const hover = (i: number) => ({
    onMouseEnter: () => setActive(i),
    onMouseLeave: () => setActive(null),
  });

  return (
    <article className="c-read b-paper">
      <p className="c-kicker">Your writing, read closely</p>
      <h2>{reading.headline}</h2>
      <p className="c-lede">{reading.thesis}</p>

      <h3>The text</h3>
      <p className="c-aside">
        This is what you pasted, unchanged. Each number leads to a note below, and the color shows
        the theme.
      </p>
      <fieldset className="c-layers">
        <legend className="sr-only">Also mark</legend>
        <label>
          <input
            type="checkbox"
            checked={show.pauses}
            onChange={(e) => setShow((s) => ({ ...s, pauses: e.target.checked }))}
          />
          <span>
            <span className="c-pause">—</span> pauses ({m.pauses})
          </span>
        </label>
        <label>
          <input
            type="checkbox"
            checked={show.repeats}
            onChange={(e) => setShow((s) => ({ ...s, repeats: e.target.checked }))}
          />
          <span>
            <span className="c-again">words</span> you repeat ({m.repeated.length})
          </span>
        </label>
      </fieldset>
      <p className="c-text">
        {pieces.map((x) => (
          <Fragment key={x.from}>
            {raw(x.after, x.from)}
            <mark
              className={`${color(patterns[x.i]!.theme)} ${active === x.i ? "c-on" : ""}`}
              {...hover(x.i)}
            >
              {raw(x.from, x.to)}
              <a
                href={`#note-${x.i + 1}`}
                aria-label={`Note ${x.i + 1}`}
                onFocus={() => setActive(x.i)}
                onBlur={() => setActive(null)}
              >
                {x.i + 1}
              </a>
            </mark>
          </Fragment>
        ))}
        {raw(pieces.at(-1)?.to ?? 0, text.length)}
      </p>

      <h3>The evidence</h3>
      <ol className="c-notes">
        {patterns.map((p, i) => (
          <li key={i} id={`note-${i + 1}`} {...hover(i)}>
            <p className="c-quotes">
              <b>{i + 1}</b>
              {p.marks.map(([from, to]) => (
                <q key={from} className={color(p.theme)}>
                  {text.slice(from, to)}
                </q>
              ))}
            </p>
            <p>{p.note}</p>
            <p className="c-aside">
              {p.device}, counted as {p.theme}
            </p>
          </li>
        ))}
      </ol>

      {reading.other && (
        <>
          <h3>The case against this reading</h3>
          <p>{reading.other}</p>
        </>
      )}
      {reading.question && (
        <>
          <h3>What the piece leaves unanswered</h3>
          <p>{reading.question}</p>
        </>
      )}

      <h3>The themes, counted</h3>
      <ul className="c-codes">
        {themes.map((t) => (
          <li key={t.name} className={color(t.name)}>
            <h4>{t.name}</h4>
            <p>{t.means}</p>
            <p className="c-aside">
              <i style={{ width: `${(t.passages / most) * 40}%` }} aria-hidden="true" />
              {passages(t.passages)}, in {t.sentences} of {m.sentences}{" "}
              {m.sentences === 1 ? "sentence" : "sentences"}
            </p>
          </li>
        ))}
      </ul>
      <p className="c-aside">
        The piece has {m.words} words in {m.sentences}{" "}
        {m.sentences === 1 ? "sentence" : "sentences"}
        {m.sentences > 1 && `. The shortest is ${m.shortest} words and the longest is ${m.longest}`}
        .
        {m.repeated.length > 0 &&
          ` Words that come back: ${m.repeated.map((r) => `${r.word} (${r.count})`).join(", ")}.`}
      </p>
      <p className="c-aside">
        An AI wrote this reading and chose the themes, so argue with it. dogear checks that every
        highlight is really in your text and does the counting itself.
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
