import { memo, useLayoutEffect, useMemo, useRef, type CSSProperties } from "react";
import { squares, stickers, type Sticker } from "@/lib/word-stickers";
import "../word-sheet.css";

const One = memo(function One({ s, hue }: { s: Sticker; hue: string | null | undefined }) {
  if (s.kind === "break") return <span className="w-break" />;
  if (s.kind === "stop") return <span className={`w-stop w-${s.size}`} />;
  // `hue` is a theme's class, null for a word outside every theme, and undefined when there are none.
  const tone = hue === undefined ? `w-a-${s.color} w-b-${s.second}` : (hue ?? "w-quiet");
  return (
    <span className={`w-word ${s.middle ? "" : "w-short"} ${tone}`} data-word={s.word}>
      <b>{s.first}</b>
      {s.middle > 0 && (
        <i className={`w-${s.shape}`} style={{ "--k": s.middle } as CSSProperties} />
      )}
      {s.last && <b>{s.last}</b>}
    </span>
  );
});

/**
 * A text as stickers, sized to fill its sheet. It's a picture of words that are on the page
 * already, so screen readers skip it.
 */
export function WordSheet({
  text,
  hue,
  className = "",
}: {
  text: string;
  hue?: (from: number, to: number) => string | null;
  className?: string;
}) {
  const list = useMemo(() => stickers(text), [text]);
  const sheet = useRef<HTMLDivElement>(null);
  // The size in the CSS is a good guess. Text with many short lines needs a little less than that.
  useLayoutEffect(() => {
    const box = sheet.current;
    if (!box) return;
    let fit = 1;
    box.style.setProperty("--fit", "1");
    for (let i = 0; i < 5 && box.scrollHeight > box.clientHeight + 1; i++) {
      fit *= Math.max(0.5, Math.sqrt(box.clientHeight / box.scrollHeight) * 0.98);
      box.style.setProperty("--fit", String(fit));
    }
  }, [list]);
  const one = (s: Sticker, i: number) => (
    <One key={i} s={s} hue={hue && s.kind === "word" ? hue(s.from, s.to) : undefined} />
  );
  return (
    <div ref={sheet} className={`w-sheet ${className}`} aria-hidden="true">
      <div style={{ "--n": Math.max(6, squares(list)) } as CSSProperties}>
        {list.map((s, i) => {
          // A full stop stays with its word, so it never starts a line.
          if (s.kind === "stop" && list[i - 1]?.kind === "word") return null;
          const next = list[i + 1];
          if (s.kind !== "word" || next?.kind !== "stop") return one(s, i);
          return (
            <span key={i} className="w-pair">
              {one(s, i)}
              {one(next, i + 1)}
            </span>
          );
        })}
      </div>
    </div>
  );
}
