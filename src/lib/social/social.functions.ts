import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { FEELINGS, MAX_FEELINGS, MAX_THEMES, THEMES } from "./ideas";
import type { Bare, Db, Me } from "./store";

/** What a page learns about the person looking at it. */
export type Viewer = {
  /** False until a database is connected. */
  on: boolean;
  signedIn: boolean;
  me: Me | null;
};
export type Result<T> = { ok: true; data: T } | { ok: false; error: string };

async function open() {
  const { configured, db, prepared } = await import("./db.server");
  if (!configured()) return null;
  await prepared();
  const { signedIn } = await import("./auth.server");
  const user = await signedIn();
  const store = await import("./store");
  return { db, store, user, me: user && (await store.getMe(db, user.id)) };
}
type Open = NonNullable<Awaited<ReturnType<typeof open>>>;

/** For reading a page. The viewer is null for someone who hasn't signed in. */
async function look<T>(
  read: (o: Open, viewer: string | null) => Promise<T>,
): Promise<Viewer & { data: T | null }> {
  const o = await open();
  if (!o) return { on: false, signedIn: false, me: null, data: null };
  return {
    on: true,
    signedIn: Boolean(o.user),
    me: o.me,
    data: await read(o, o.me && o.user ? o.user.id : null),
  };
}

/** For changing something. It needs a signed-in reader with a profile. */
async function act<T>(
  run: (db: Db, viewer: string, store: Open["store"]) => Promise<T>,
): Promise<Result<T>> {
  const o = await open();
  if (!o) return { ok: false, error: "Accounts aren't on yet." };
  if (!o.user || !o.me) return { ok: false, error: "Sign in first." };
  return tell(o, () => run(o.db, o.user!.id, o.store));
}

async function tell<T>(o: Open, run: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await run() };
  } catch (e) {
    if (e instanceof o.store.Say) return { ok: false, error: e.message };
    // The error can hold what someone typed, so only its kind goes in the log.
    console.error("social failed", (e as { code?: string }).code ?? (e as Error).name);
    return { ok: false, error: "That didn't save. Try again in a minute." };
  }
}

const handle = z.string().max(40);
const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((d) => new Date(`${d}T00:00:00Z`).toJSON()?.startsWith(d) ?? false);
const id = z.number().int().positive().max(2_147_483_647);
const status = z.enum(["read", "reading", "want"]);
const theme = z.enum(THEMES);
const year = z.number().int().min(-3000).max(2200).nullable();
const title = z.string().trim().min(1).max(300);
const author = z.string().max(200);

// ---- Pages ----

export const viewer = createServerFn({ method: "GET" }).handler(() => look(async () => null));

export const getProfile = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) =>
    z
      .object({
        handle,
        tab: z.enum(["read", "reading", "want", "reviews"]).default("read"),
        page: z.number().int().min(0).max(1000).default(0),
      })
      .parse(d),
  )
  .handler(({ data }) =>
    look((o, v) => o.store.profilePage(o.db, v, data.handle, { tab: data.tab, page: data.page })),
  );

export const getWork = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => id.parse(d))
  .handler(({ data }) => look((o, v) => o.store.workPage(o.db, v, data)));

export const getGreatReads = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) =>
    z.object({ kind: z.enum(["book", "article"]), theme: theme.nullable() }).parse(d),
  )
  .handler(({ data }) => look((o, v) => o.store.greatReads(o.db, v, data.kind, data.theme)));

/** What the front page shows from readers' shelves. */
export const getFront = createServerFn({ method: "GET" }).handler(() =>
  look(async (o, v) => {
    const [reviews, great] = await Promise.all([
      o.store.justLogged(o.db, v),
      o.store.greatReads(o.db, v, "book"),
    ]);
    return { reviews, popular: great.list.slice(0, 6), themes: great.themes.slice(0, 12) };
  }),
);

export const getFeed = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.string().datetime().nullable().parse(d))
  .handler(({ data }) =>
    look(async (o, v) => {
      if (!v) return null;
      const [feed, borrow, people] = await Promise.all([
        o.store.feed(o.db, v, data),
        o.store.borrow(o.db, v),
        o.store.friendsPage(o.db, v),
      ]);
      return { feed, borrow, friends: people.friends, waiting: people.askedYou.length };
    }),
  );

export const getFriends = createServerFn({ method: "GET" }).handler(() =>
  look(async (o, v) => (v ? o.store.friendsPage(o.db, v) : null)),
);

export const getSettings = createServerFn({ method: "GET" }).handler(() =>
  look(async (o, v) =>
    v && o.user
      ? { blocked: await o.store.blockedReaders(o.db, v), hasEmail: o.user.hasEmail }
      : null,
  ),
);

export const getInviter = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.string().max(40).parse(d))
  .handler(({ data }) => look((o) => o.store.inviter(o.db, data)));

export const getBare = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.number().int().min(0).parse(d))
  .handler(
    async ({ data }): Promise<Bare[]> =>
      (await look(async (o, v) => (v ? o.store.bareWorks(o.db, v, data) : []))).data ?? [],
  );

// ---- Changes ----

/** A username is all it takes. The profile starts friends-only, and the rest is in settings. */
export const join = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ handle }).parse(d))
  .handler(async ({ data }): Promise<Result<Me>> => {
    const o = await open();
    if (!o) return { ok: false, error: "Accounts aren't on yet." };
    if (o.me) return { ok: false, error: "You already have a profile. Reload the page to see it." };
    return tell(o, async () => {
      const free = await o.store.freeHandle(o.db, data.handle);
      const save = (id: string) =>
        o.store.saveProfile(o.db, id, { handle: free, name: free, bio: "", visibility: "friends" });
      if (o.user) return save(o.user.id);
      const { overLimit } = await import("@/lib/ai-limit.server");
      const over = await overLimit("joins");
      if (over) throw new o.store.Say(over.error);
      const { makeReader } = await import("./auth.server");
      const id = await makeReader();
      try {
        return await save(id);
      } catch (e) {
        // Someone else took the name a moment ago, so don't leave an account without a profile.
        await o.store.deleteReader(o.db, id);
        throw e;
      }
    });
  });

/** For readers without an email. The link opens the account on another device. */
export const newSignInLink = createServerFn({ method: "POST" }).handler(
  async (): Promise<Result<string>> => {
    const o = await open();
    if (!o?.user || !o.me) return { ok: false, error: "Sign in first." };
    if (o.user.hasEmail) return { ok: false, error: "You sign in with your email and password." };
    const { newSignInKey } = await import("./auth.server");
    return tell(o, () => newSignInKey(o.user!));
  },
);

/** For readers without an email, who have no password to type. The rest go through Better Auth. */
export const deleteProfile = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ handle }).parse(d))
  .handler(async ({ data }): Promise<Result<true>> => {
    const o = await open();
    if (!o?.user || !o.me) return { ok: false, error: "Sign in first." };
    if (o.user.hasEmail) return { ok: false, error: "Enter your password to delete your account." };
    return tell(o, async () => {
      const { cleanHandle } = await import("./works");
      if (cleanHandle(data.handle) !== o.me!.handle)
        throw new o.store.Say("That isn't your username, so your account is still here.");
      await o.store.deleteReader(o.db, o.user!.id);
      return true as const;
    });
  });

export const saveProfile = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        handle,
        name: z.string().trim().min(1).max(60),
        bio: z.string().max(300),
        visibility: z.enum(["public", "friends", "private"]),
      })
      .parse(d),
  )
  .handler(async ({ data }): Promise<Result<Me>> => {
    const o = await open();
    if (!o?.user) return { ok: false, error: "Sign in first." };
    return tell(o, () => o.store.saveProfile(o.db, o.user!.id, data));
  });

export const newInviteCode = createServerFn({ method: "POST" }).handler(() =>
  act((db, me, s) => s.newInviteCode(db, me)),
);

export const acceptInvite = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ code: z.string().max(40), joined: z.boolean() }).parse(d),
  )
  .handler(({ data }) => act((db, me, s) => s.acceptInvite(db, me, data.code, data.joined)));

export const changeFriend = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z.object({ handle, to: z.enum(["ask", "yes", "no", "remove"]) }).parse(d),
  )
  .handler(({ data }) =>
    act(async (db, me, s) => {
      if (data.to === "ask") return s.askFriend(db, me, data.handle);
      if (data.to === "remove") await s.removeFriend(db, me, data.handle);
      else await s.answerFriend(db, me, data.handle, data.to === "yes");
      return null;
    }),
  );

export const changeBlock = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ handle, on: z.boolean() }).parse(d))
  .handler(({ data }) =>
    act(async (db, me, s) => {
      await (data.on ? s.blockReader : s.unblockReader)(db, me, data.handle);
      return null;
    }),
  );

export const sendReport = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        handle,
        reason: z.enum(["harassment", "hate", "sexual", "spam", "other"]),
        details: z.string().max(1000),
      })
      .parse(d),
  )
  .handler(({ data }) => act(async (db, me, s) => (await s.reportReader(db, me, data), true)));

export const logEntry = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .object({
        work: z.union([
          z.object({ workId: id }),
          z.object({
            kind: z.literal("book"),
            title,
            author,
            year: year.optional(),
            cover: id.nullable().optional(),
          }),
          z.object({ kind: z.literal("article"), title, author, url: z.string().max(2000) }),
        ]),
        status,
        themes: z.array(theme).max(MAX_THEMES),
        feelings: z.array(z.enum(FEELINGS)).max(MAX_FEELINGS),
        passOn: z.boolean(),
        review: z.string().max(5000),
        spoilers: z.boolean(),
        today: day,
      })
      .parse(d),
  )
  .handler(({ data }) => act((db, me, s) => s.saveEntry(db, me, data)));

export const removeEntry = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => id.parse(d))
  .handler(({ data }) => act(async (db, me, s) => (await s.deleteEntry(db, me, data), null)));

export const favoriteEntry = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id, on: z.boolean() }).parse(d))
  .handler(({ data }) =>
    act(async (db, me, s) => (await s.setFavorite(db, me, data.id, data.on), null)),
  );

export const likeEntry = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ id, on: z.boolean() }).parse(d))
  .handler(({ data }) =>
    act(async (db, me, s) => (await s.setLike(db, me, data.id, data.on), null)),
  );

export const IMPORT_BATCH = 200;
export const importRows = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .array(
        z.object({
          title,
          author,
          isbn: z.string().max(13).nullable(),
          year,
          status,
          passOn: z.boolean(),
          readOn: day.nullable(),
          addedOn: day.nullable(),
          review: z.string().max(5000),
        }),
      )
      .max(IMPORT_BATCH)
      .parse(d),
  )
  .handler(({ data }) => act((db, me, s) => s.importEntries(db, me, data)));

export const fillCovers = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) =>
    z
      .array(z.object({ workId: id, cover: id }))
      .max(40)
      .parse(d),
  )
  .handler(({ data }) => act(async (db, me, s) => (await s.fillCovers(db, me, data), null)));

export const exportProfile = createServerFn({ method: "POST" }).handler(() =>
  act((db, me, s) => s.exportAll(db, me)),
);
