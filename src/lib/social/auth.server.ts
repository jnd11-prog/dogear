import { createHash, randomBytes } from "node:crypto";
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
    // New readers only pick a username, in makeReader(). Early accounts still sign in with an email.
    disabledPaths: ["/sign-up/email"],
    // As long as browsers allow. A visit starts it over, so only a long break signs someone out.
    session: { expiresIn: 60 * 60 * 24 * 400 },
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

const random = () => randomBytes(24).toString("base64url");
// Better Auth wants an email and a password. A reader with only a username gets random ones, on a
// domain that can never exist, and doesn't see them unless they ask for a sign-in link.
const NO_EMAIL = "@reader.invalid";

export type SignedIn = { id: string; email: string; hasEmail: boolean };

/** Who is asking, according to their session cookie. */
export async function signedIn(): Promise<SignedIn | null> {
  const s = await (await getAuth()).api.getSession({ headers: getRequestHeaders() });
  if (!s) return null;
  return { id: s.user.id, email: s.user.email, hasEmail: !s.user.email.endsWith(NO_EMAIL) };
}

/** Makes an account and signs this browser in to it. */
export async function makeReader(): Promise<string> {
  const made = await (
    await getAuth()
  ).api.signUpEmail({
    body: { email: `${random().toLowerCase()}${NO_EMAIL}`, password: random(), name: "Reader" },
    headers: getRequestHeaders(),
  });
  return made.user.id;
}

/** The secret part of a sign-in link. Only its hash is kept, so a new link ends the last one. */
export async function newSignInKey(user: SignedIn): Promise<string> {
  const secret = random();
  const { internalAdapter, password } = await (await getAuth()).$context;
  await internalAdapter.updatePassword(user.id, await password.hash(secret));
  return `${user.email.slice(0, -NO_EMAIL.length)}.${secret}`;
}
