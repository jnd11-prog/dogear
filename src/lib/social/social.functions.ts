import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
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
const rating = z.number().int().min(1).max(10).nullable();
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
  .inputValidator((d: unknown) => z.enum(["book", "article"]).parse(d))
  .handler(({ data }) => look((o, v) => o.store.greatReads(o.db, v, data)));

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
      return { feed, borrow, friends: people.friends.length, waiting: people.askedYou.length };
    }),
  );

export const getFriends = createServerFn({ method: "GET" }).handler(() =>
  look(async (o, v) => (v ? o.store.friendsPage(o.db, v) : null)),
);

export const getBlocked = createServerFn({ method: "GET" }).handler(() =>
  look(async (o, v) => (v ? o.store.blockedReaders(o.db, v) : [])),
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
        rating,
        review: z.string().max(5000),
        spoilers: z.boolean(),
        readOn: day.nullable(),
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
          rating,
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
