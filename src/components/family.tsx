/** The mark, header, photo and footer. The look is shared with Shelomi's other projects. */
function Mark() {
  return (
    <svg className="f-m" viewBox="0 0 48 48" aria-hidden="true">
      <path d="M-400 24H448" />
      <path className="f-g f-mk" d="M10 7h18l10 10v24h-28z" />
      <path d="M28 7v10h10" />
      <path d="M-400 24H448" />
    </svg>
  );
}

export function FamilyHeader({
  links,
}: {
  links: { label: string; href: string; wide?: boolean; here?: boolean }[];
}) {
  return (
    <header className="f-head">
      <a className="f-me" href="/">
        <Mark />
        Dogear
      </a>
      <nav aria-label="Main">
        {links.map((l) => (
          <a
            key={l.href}
            href={l.href}
            className={l.wide ? "f-x" : undefined}
            aria-current={l.here ? "page" : undefined}
          >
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
      <p className="f-pad f-small a-foot">
        <a href="/privacy">Privacy</a>{" "}
        <a href="https://github.com/sotextual/dogear/issues">Contact</a>{" "}
        <a href="https://github.com/sotextual/dogear">Code</a>
      </p>
    </footer>
  );
}
