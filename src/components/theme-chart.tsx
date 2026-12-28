import { useEffect, useRef } from "react";
import { monthsOf, themeCounts, type Entry } from "@/lib/journal";

const ROWS = 8;
const monthName = (month: string, style: "short" | "long") =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString("en-US", {
    month: style,
    ...(style === "long" ? { year: "numeric" } : {}),
    timeZone: "UTC",
  });

/** One mark per entry: a filled circle for writing, an open square for a book. */
export function ThemeChart({ entries }: { entries: Entry[] }) {
  const box = useRef<HTMLDivElement>(null);
  // On a narrow screen, start at the latest month.
  useEffect(() => {
    if (box.current) box.current.scrollLeft = box.current.scrollWidth;
  }, [entries]);

  const tagged = entries.filter((e) => e.themes.length);
  const months = monthsOf(tagged);
  const shown = tagged.filter((e) => months.includes(e.date.slice(0, 7)));
  const all = themeCounts(shown);
  const themes = all.slice(0, ROWS);
  if (!themes.length) return null;
  const rest = all.length - themes.length;

  return (
    <figure className="j-chart">
      <figcaption className="j-key">
        <span>
          <i className="j-dot j-wrote" /> you wrote it
        </span>
        <span>
          <i className="j-dot j-read" /> you read it
        </span>
        <span className="f-soft">Each mark is one entry. Select one to open it.</span>
      </figcaption>
      <div ref={box} className="f-tw" tabIndex={0} role="region" aria-label="Themes by month">
        <table>
          <thead>
            <tr>
              <th scope="col">Theme</th>
              {months.map((m, i) => (
                <th scope="col" key={m} abbr={monthName(m, "long")}>
                  {monthName(m, "short")}
                  {(i === 0 || m.endsWith("-01")) && <span>{m.slice(0, 4)}</span>}
                </th>
              ))}
              <th scope="col">Entries</th>
            </tr>
          </thead>
          <tbody>
            {themes.map(({ name, count }) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                {months.map((m) => (
                  <td key={m}>
                    <div className="j-marks">
                      {shown
                        .filter(
                          (e) => e.date.startsWith(m) && e.themes.some((t) => t.name === name),
                        )
                        .reverse()
                        .map((e) => {
                          const label = `${e.kind === "read" ? "Read" : "Wrote"}: ${e.title || "untitled"}, ${e.date}`;
                          return (
                            <a key={e.id} href={`#entry-${e.id}`} aria-label={label} title={label}>
                              <i className={`j-dot j-${e.kind}`} />
                            </a>
                          );
                        })}
                    </div>
                  </td>
                ))}
                <td>{count}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rest > 0 && (
        <p className="f-small f-soft">
          {rest} more {rest === 1 ? "theme is" : "themes are"} in the entries below.
        </p>
      )}
    </figure>
  );
}
