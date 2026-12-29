import type { ReactNode } from "react";

/** The mark, header, photo and footer that every Shelomi project shares. */
type Project = { id: string; name: string; href: string | null; art: ReactNode };
// Each mark is drawn on one long line, so they join when they sit side by side in the footer.
const PROJECTS: Project[] = [
  {
    id: "me",
    name: "Shelomi",
    href: "https://shelomi.framer.media/",
    art: (
      <>
        <path d="M-400 24H448" />
        <path
          className="f-g f-mk"
          d="M24.0 2.5L28.3 12.3L36.2 9.4L34.8 17.8L45.2 20.3L36.3 26.2L40.5 33.5L32.0 33.6L31.4 44.2L24.0 36.5L17.5 41.9L16.0 33.6L5.4 34.8L11.7 26.2L5.3 20.7L13.2 17.8L10.2 7.5L19.7 12.3Z"
        />
        <circle className="f-f" cx="24" cy="24" r="5" />
      </>
    ),
  },
  {
    id: "ship",
    name: "Shipgate",
    href: "https://sotextual.github.io/shipgate/",
    art: (
      <>
        <path d="M-400 24H24" />
        <circle className="f-g f-mk" cx="24" cy="24" r="17" />
        <path d="M7 24H24" />
        <path d="M24 7V41" />
        <path d="M41 24H448" />
      </>
    ),
  },
  {
    id: "probe",
    name: "Probe",
    href: "https://github.com/sotextual/probe",
    art: (
      <>
        <path d="M41 24H448" />
        <path d="M-400 24H7" />
        <circle className="f-g f-mk" cx="24" cy="24" r="17" />
        <path d="M-400 24H24" />
        <circle className="f-f" cx="26" cy="24" r="5" />
      </>
    ),
  },
  {
    id: "laro",
    name: "Laro",
    href: "https://laro-fc.jnd11.workers.dev/",
    art: (
      <>
        <path d="M-400 24H448" />
        <circle className="f-g f-mk" cx="24" cy="24" r="17" />
        <path className="f-f" d="M24 15.5l8.1 5.9-3.1 9.5h-10l-3.1-9.5z" />
      </>
    ),
  },
  {
    id: "dog",
    name: "Dogear",
    href: "https://dogear-liard.vercel.app/",
    art: (
      <>
        <path d="M-400 24H448" />
        <path className="f-g f-mk" d="M10 7h18l10 10v24h-28z" />
        <path d="M28 7v10h10" />
        <path d="M-400 24H448" />
      </>
    ),
  },
  {
    id: "nak",
    name: "Nak",
    href: null,
    art: (
      <>
        <path d="M-400 24H448" />
        <circle className="f-g f-mk" cx="13.5" cy="24" r="9" />
        <circle className="f-g f-mk" cx="34.5" cy="24" r="9" />
      </>
    ),
  },
];
const HERE = "dog";

export function Mark({ id, joined = false }: { id: string; joined?: boolean }) {
  const p = PROJECTS.find((x) => x.id === id);
  return (
    <svg
      className={`f-m ${joined && id === HERE ? "f-here" : ""} ${joined ? "f-joined" : ""}`}
      viewBox="0 0 48 48"
      aria-hidden="true"
    >
      {p?.art}
    </svg>
  );
}

export function FamilyHeader({
  links,
}: {
  links: { label: string; href: string; wide?: boolean }[];
}) {
  return (
    <header className="f-head">
      <a className="f-me" href="/">
        <Mark id={HERE} />
        {PROJECTS.find((p) => p.id === HERE)?.name}
      </a>
      <nav aria-label="Main">
        {links.map((l) => (
          <a key={l.href} href={l.href} className={l.wide ? "f-x" : undefined}>
            {l.label}
          </a>
        ))}
      </nav>
    </header>
  );
}

export function FamilyPhoto({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="f-stage">
      <img src={src} alt={alt} width={2400} height={840} />
    </div>
  );
}

export function FamilyFooter() {
  return (
    <footer>
      <ul className="f-strip" aria-label="All projects">
        {PROJECTS.map((p) => (
          <li key={p.id}>
            {p.id === HERE ? (
              <a href="/" aria-current="page">
                <Mark id={p.id} joined />
                {p.name}
              </a>
            ) : p.href ? (
              <a href={p.href}>
                <Mark id={p.id} joined />
                {p.name}
              </a>
            ) : (
              <span className="f-soon">
                <Mark id={p.id} joined />
                {p.name}, soon
              </span>
            )}
          </li>
        ))}
      </ul>
      <p className="f-pad f-small">
        <a href="/privacy">Privacy</a>
      </p>
    </footer>
  );
}
