import { useRouterState } from "@tanstack/react-router";
import { FamilyHeader } from "@/components/family";

/** The order along the top of a computer, where there's room for one more. */
const TOP = [
  ["Find", "/"],
  ["Books", "/reads"],
  ["Friends", "/feed"],
  ["Journal", "/journal"],
  ["You", "/me"],
  ["Log", "/log"],
] as const;

const TABS = [
  {
    label: "Find",
    href: "/",
    icon: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5 20 20",
  },
  { label: "Journal", href: "/journal", icon: "M6 4h12v16H6zM9.5 4v16M13 9h2.5" },
  { label: "Log", href: "/log", icon: "M12 5v14M5 12h14" },
  {
    label: "Friends",
    href: "/feed",
    icon: "M9 5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM2.5 20c0-3.5 2.8-5.5 6.5-5.5s6.5 2 6.5 5.5M15.5 5.3a3.5 3.5 0 0 1 0 6.5M18 14.8c2.2.7 3.5 2.5 3.5 5.2",
  },
  {
    label: "You",
    href: "/me",
    icon: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.5 20.5c0-3.8 3.2-6 7.5-6s7.5 2.2 7.5 6",
  },
];

const tabFor = (path: string, me: string | undefined) => {
  if (path === "/") return "/";
  if (path.startsWith("/journal")) return "/journal";
  if (path === "/log") return "/log";
  if (/^\/(feed|friends|reads|read\/|i\/)/.test(path)) return "/feed";
  if (path === "/settings" || path === "/import" || path === "/join") return "/me";
  // Someone else's profile belongs with friends.
  if (path.startsWith("/u/")) return me && path === `/u/${me}` ? "/me" : "/feed";
  return null;
};

/** The same places on every page: along the top on a computer, along the bottom on a phone. */
export function AppNav({ me }: { me?: string | undefined }) {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const here = tabFor(path, me);
  const top = /^\/(reads$|read\/)/.test(path) ? "/reads" : here;
  return (
    <>
      <FamilyHeader
        links={TOP.map(([label, href]) => ({ label, href, wide: true, here: href === top }))}
      />
      <nav className="a-bar" aria-label="Main">
        {TABS.map((t) => (
          <a
            key={t.href}
            href={t.href}
            className={t.href === "/log" ? "a-log" : undefined}
            aria-current={t.href === here ? "page" : undefined}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={t.icon} />
            </svg>
            {t.label}
          </a>
        ))}
      </nav>
    </>
  );
}
