/** dogear's header, photo and footer. */
export function FamilyHeader({
  links,
}: {
  links: { label: string; href: string; wide?: boolean; here?: boolean }[];
}) {
  return (
    <header className="f-head">
      <a className="f-me a-mark" href="/" aria-label="dogear">
        <span aria-hidden="true">
          d<i />
          gear
        </span>
      </a>
      <nav aria-label="Main">
        {links.map((l) => (
          <a
            key={l.href}
            href={l.href}
            className={[l.wide && "f-x", l.href === "/log" && "a-log"].filter(Boolean).join(" ")}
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
