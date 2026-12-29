import { createHash } from "node:crypto";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { betterAuth } from "better-auth";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { getPool, prepared } from "./db.server";

// The cookie secret comes from the database address, which is already a secret, so a new project
// needs one setting instead of two. A new database password signs everyone out.
export const secret = () =>
  process.env["BETTER_AUTH_SECRET"] ??
  createHash("sha256").update(`dogear sign-in ${process.env["DATABASE_URL"]}`).digest("hex");

const hosts = () => [
  "localhost:*",
  "127.0.0.1:*",
  ...["VERCEL_PROJECT_PRODUCTION_URL", "VERCEL_BRANCH_URL", "VERCEL_URL", "DOGEAR_HOST"].flatMap(
    (name) => process.env[name] ?? [],
  ),
];

const make = () =>
  betterAuth({
    database: getPool(),
    secret: secret(),
    baseURL: { allowedHosts: hosts() },
    emailAndPassword: { enabled: true, minPasswordLength: 10 },
    user: { deleteUser: { enabled: true } },
    // Counts live in the database, because each server on Vercel has its own memory.
    rateLimit: { enabled: process.env["NODE_ENV"] === "production", storage: "database" },
    telemetry: { enabled: false },
    // Has to come last.
    plugins: [tanstackStartCookies()],
  });

let auth: ReturnType<typeof make> | undefined;

export async function getAuth() {
  await prepared();
  return (auth ??= make());
}

/** Who is asking, according to their session cookie. */
export async function signedIn(): Promise<{ id: string; name: string } | null> {
  const s = await (await getAuth()).api.getSession({ headers: getRequestHeaders() });
  return s ? { id: s.user.id, name: s.user.name } : null;
}
