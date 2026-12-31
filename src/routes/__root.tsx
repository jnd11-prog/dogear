import {
  Outlet,
  Link,
  createRootRoute,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import type { ReactNode } from "react";

import appCss from "../styles.css?url";

function MessageScreen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="fam">
      <main className="d-message">
        <h1>{title}</h1>
        {children}
      </main>
    </div>
  );
}

function NotFoundComponent() {
  return (
    <MessageScreen title="Page not found">
      <p className="f-soft">There is nothing at this address. It may have moved.</p>
      <div className="f-row">
        <Link to="/" className="f-btn">
          Go home
        </Link>
      </div>
    </MessageScreen>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <MessageScreen title="This page didn't load">
      <p className="f-soft">Something went wrong on our end.</p>
      <div className="f-row">
        <button
          type="button"
          className="f-btn"
          onClick={() => {
            router.invalidate();
            reset();
          }}
        >
          Try again
        </button>
        <a href="/" className="f-btn f-q">
          Go home
        </a>
      </div>
    </MessageScreen>
  );
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "dogear: a reading room that starts with your writing" },
      {
        name: "description",
        content: "Paste your writing, get three books picked by AI from open book databases.",
      },
      { name: "theme-color", content: "#121212" },
      { name: "color-scheme", content: "dark" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
    ],
  }),
  shellComponent: RootShell,
  component: Outlet,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
