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
  }, [patterns, text]);
  const most = Math.max(...themes.map((t) => t.passages));
  const hover = (i: number) => ({
    onMouseEnter: () => setActive(i),
    onMouseLeave: () => setActive(null),
  });

  return (
    <div className="c-read b-paper">
      <h2>Your writing, read closely</h2>
      <p className="f-small f-soft">
        This is your text exactly as you pasted it. Each number matches a note, and the color shows
        the theme it was coded as.
      </p>
      <fieldset className="f-choice c-layers">
        <legend className="sr-only">Also mark</legend>
        <label>
          <input
            type="checkbox"
            checked={show.pauses}
            onChange={(e) => setShow((s) => ({ ...s, pauses: e.target.checked }))}
          />
          <span className="c-pause">—</span> pauses ({m.pauses})
        </label>
        <label>
          <input
            type="checkbox"
            checked={show.repeats}
            onChange={(e) => setShow((s) => ({ ...s, repeats: e.target.checked }))}
          />
          <span className="c-again">words</span> you repeat ({m.repeated.length})
        </label>
      </fieldset>
      <div className="c-page">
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
        <ol className="c-notes">
          {patterns.map((p, i) => (
            <li
              key={i}
              id={`note-${i + 1}`}
              className={`${color(p.theme)} ${active === i ? "c-on" : ""}`}
              {...hover(i)}
            >
              <h3>
                {i + 1}. {p.device}
                <span>{p.theme}</span>
              </h3>
              <p>{p.note}</p>
            </li>
          ))}
        </ol>
      </div>

      <h2>What it adds up to</h2>
      <div className="c-argue">
        <div>
          <h3>One reading</h3>
          <p>{reading.claim}</p>
        </div>
        {reading.other && (
          <div>
            <h3>Another way to read it</h3>
            <p>{reading.other}</p>
          </div>
        )}
        {reading.question && (
          <div>
            <h3>What it leaves open</h3>
            <p>{reading.question}</p>
          </div>
        )}
      </div>

      <h2>The themes, counted</h2>
      <div className="f-tw">
        <table className="c-codes">
          <thead>
            <tr>
              <th scope="col">Theme</th>
              <th scope="col">What counts as it</th>
              <th scope="col">Passages</th>
              <th scope="col">Sentences it touches</th>
            </tr>
          </thead>
          <tbody>
            {themes.map((t) => (
              <tr key={t.name}>
                <th scope="row">
                  <i className={`c-swatch ${color(t.name)}`} aria-hidden="true" />
                  {t.name}
                </th>
                <td>{t.means}</td>
                <td aria-label={passages(t.passages)}>
                  <span className="c-count">
                    <i
                      className={color(t.name)}
                      style={{ width: `${(t.passages / most) * 96}px` }}
                    />
                    {t.passages}
                  </span>
                </td>
                <td>
                  {t.sentences} of {m.sentences} (
                  {Math.round((t.sentences / Math.max(1, m.sentences)) * 100)}%)
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="f-small">
        {m.words} words in {m.sentences} {m.sentences === 1 ? "sentence" : "sentences"}
        {m.sentences > 1 && `, the shortest ${m.shortest} words and the longest ${m.longest}`}.
        {m.repeated.length > 0 &&
          ` Words you repeat: ${m.repeated.map((r) => `${r.word} (${r.count})`).join(", ")}.`}
      </p>
      <p className="f-small f-soft">
        An AI chose the passages and themes, so treat this as one reader’s opinion. dogear checks
        that every highlight is really in your text and does the counting itself.
      </p>
    </div>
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
